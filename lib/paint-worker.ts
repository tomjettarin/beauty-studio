import { prepareRaster, renderCpu, type Image, type RasterSlot, type RenderFace } from "./composite"
import { drawGrade, gradeOnGpu, type GradeField } from "./grade-gl"
import { interactivePixelSize, scaleShape, shapeGain, warpStride } from "./interactive"
import { scaleMask } from "./studio"
import { interocular } from "./topology"
import { identityFaceAdjust, type Recipe } from "./types"
import { scaleLiquify, warpField } from "./warp"
import type { PaintJob, PaintReply } from "./paint-job"

const slot: RasterSlot = { current: null }

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<PaintJob>) => void) | null
  postMessage: (message: PaintReply, transfer: Transferable[]) => void
}

scope.onmessage = (event) => {
  const job = event.data
  const image = { width: job.width, height: job.height, rgba: job.rgba }
  const faces = job.faces.map((face) => ({
    points: face.points,
    score: face.score,
    person: face.person,
    adjust: face.adjust,
  }))
  const gpu = gradeImage(image, faces, job)
  const out = gpu ?? renderCpu(image, faces, job.recipe, job.hair, job.skin, slot)
  const reply: PaintReply = { id: job.id, width: out.width, height: out.height, rgba: out.rgba }
  scope.postMessage(reply, [out.rgba.buffer])
}

let surface: { canvas: OffscreenCanvas; gl: WebGL2RenderingContext } | null = null

function gradeImage(
  image: { width: number; height: number; rgba: Uint8ClampedArray },
  faces: RenderFace[],
  job: PaintJob,
): { width: number; height: number; rgba: Uint8ClampedArray } | null {
  if (typeof OffscreenCanvas === "undefined" || !gradeOnGpu(job.recipe)) return null
  try {
    const fit = interactivePixelSize(job.width, job.height, 1600)
    const small = fit.width === job.width && fit.height === job.height ? image : downscale(image, fit.width, fit.height)
    const facesSmall = scaleFaces(job, small.width, small.height)
    const hair = job.hair ? scaleMask(job.hair, job.width, job.height, small.width, small.height) : null
    const skin = job.skin ? scaleMask(job.skin, job.width, job.height, small.width, small.height) : null
    const raster = prepareRaster(small, facesSmall, job.recipe, hair, skin, slot, true)
    const gl = glFor(job.width, job.height)
    if (!gl) return null
    const full = small.width !== job.width || small.height !== job.height
    const field = full ? settleField(job.width, job.height, faces, job.recipe) : null
    const drew = full
      ? drawGrade(gl, raster, job.recipe, job.width, job.height, {
          rgba: job.rgba,
          width: job.width,
          height: job.height,
          field,
          stride: field ? warpStride(job.width, job.height) : 1,
        })
      : drawGrade(gl, raster, job.recipe, job.width, job.height)
    if (!drew) return null
    return { width: job.width, height: job.height, rgba: readUpright(gl, job.width, job.height) }
  } catch {
    return null
  }
}

function glFor(width: number, height: number): WebGL2RenderingContext | null {
  if (!surface) {
    const canvas = new OffscreenCanvas(width, height)
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: false })
    if (!gl) return null
    surface = { canvas, gl }
  }
  if (surface.canvas.width !== width) surface.canvas.width = width
  if (surface.canvas.height !== height) surface.canvas.height = height
  return surface.gl
}

function settleField(width: number, height: number, faces: RenderFace[], recipe: Recipe): GradeField | null {
  const brushes = scaleLiquify(recipe.liquify ?? [], width, height)
  const active = faces.flatMap((face, index) => {
    if (face.score < 0.5) return []
    const adjust = recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()
    const shape = scaleShape(adjust.shape, shapeGain(interocular(face.points), height))
    const idle = shape.jaw === 0 && shape.cheek === 0 && shape.chin === 0 && shape.forehead === 0 && shape.nose === 0 && shape.eye === 0 && shape.lip === 0
    if (idle && brushes.length === 0) return []
    return [{ points: face.points, shape, person: face.person }]
  })
  if (active.length === 0 && brushes.length === 0) return null
  return warpField(width, height, active, warpStride(width, height), brushes)
}

function scaleFaces(job: PaintJob, width: number, height: number): RenderFace[] {
  const sx = width / job.width
  const sy = height / job.height
  const shared = new Map<Uint8Array, Uint8Array>()
  const mask = (source: Uint8Array | null) => {
    if (!source) return null
    const hit = shared.get(source)
    if (hit) return hit
    const scaled = scaleMask(source, job.width, job.height, width, height)
    shared.set(source, scaled)
    return scaled
  }
  return job.faces.map((face) => ({
    points: face.points.map((point) => ({ x: point.x * sx, y: point.y * sy })),
    score: face.score,
    person: mask(face.person),
    adjust: face.adjust,
  }))
}

function downscale(image: Image, width: number, height: number): Image {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const sy = Math.min(image.height - 1, Math.floor((y / height) * image.height))
    for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor((x / width) * image.width))
      const from = (sy * image.width + sx) * 4
      rgba.set(image.rgba.subarray(from, from + 4), (y * width + x) * 4)
    }
  }
  return { width, height, rgba }
}

function readUpright(gl: WebGL2RenderingContext, width: number, height: number): Uint8ClampedArray {
  const raw = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, raw)
  const rgba = new Uint8ClampedArray(width * height * 4)
  const stride = width * 4
  for (let y = 0; y < height; y++) rgba.set(raw.subarray((height - 1 - y) * stride, (height - y) * stride), y * stride)
  return rgba
}
