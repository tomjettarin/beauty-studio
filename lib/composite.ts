import { paintBorder } from "./border"
import { framedSize, sourcePixel } from "./frame"
import { healImage } from "./heal"
import { paintScene } from "./overlay"
import { applyFilter, filterById } from "./filters"
import { applyFinish, identityFinish } from "./finish"
import { skinToneMask, whitenAt, whitenPixel } from "./whiten"
import { gradePixel } from "./grade"
import { applyMakeupPixel } from "./makeup"
import { blushMask, featherRegion, linerMask, rasterPolygon, ring, skinMask } from "./mask"
import { applyBands, evenChroma, type Rgb } from "./skin"
import {
  INNER_LIP,
  LEFT_BROW,
  LEFT_EYE,
  OUTER_LIP,
  RIGHT_BROW,
  RIGHT_EYE,
  interocular,
  type Point,
} from "./topology"
import { identityFaceAdjust, type FaceAdjust, type Recipe } from "./types"
import { recolorHair } from "./hair"
import { frameOffset } from "./frame"
import { previewPixelSize } from "./preview"
import { coverageWeight, displacementAt, liquifyDelta, scaleLiquify } from "./warp"

export type Image = { width: number; height: number; rgba: Uint8ClampedArray }

export type RenderFace = {
  points: Point[]
  adjust: FaceAdjust
  score: number
  person: Uint8Array | null
}

type MaskSet = {
  skin: Uint8Array
  lip: Uint8Array
  blush: Uint8Array
  shadow: Uint8Array
  teeth: Uint8Array
  eye: Uint8Array
  brow: Uint8Array
  liner: Uint8Array
}

export function renderCpu(source: Image, faces: RenderFace[], recipe: Recipe, hair: Uint8Array | null = null, skinClasses: Uint8Array | null = null): Image {
  const size = framedSize(source.width, source.height, recipe.frame)
  const framed = recolorHair(frameImage(source, recipe), hair, recipe.hair?.hex ?? "#000000", recipe.hair?.amount ?? 0)
  const coverage = faces.map((face) => coverageWeight(size.width, size.height, face.points, face.person))
  const brushes = scaleLiquify(recipe.liquify ?? [], size.width, size.height)
  const warped = new Float32Array(size.width * size.height * 3)
  const alpha = new Uint8Array(size.width * size.height)
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      let dx = 0
      let dy = 0
      faces.forEach((face, index) => {
        if (face.score < 0.5) return
        const adjust = recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()
        const pull = displacementAt(x, y, face.points, adjust.shape)
        const weight = coverage[index][y * size.width + x] / 255
        dx += pull.dx * weight
        dy += pull.dy * weight
      })
      let cover = 0
      for (let index = 0; index < coverage.length; index++) cover = Math.max(cover, coverage[index][y * size.width + x] / 255)
      const brush = liquifyDelta(x, y, brushes, cover)
      dx += brush.dx
      dy += brush.dy
      const color = sample(framed, x + dx, y + dy)
      const slot = (y * size.width + x) * 3
      warped[slot] = color.r
      warped[slot + 1] = color.g
      warped[slot + 2] = color.b
      alpha[y * size.width + x] = color.a
    }
  }
  const blur = boxBlur(warped, size.width, size.height)
  const low = boxBlur(blur, size.width, size.height)
  const masks = faces.map((face) => (face.score < 0.5 ? null : buildMasks(size.width, size.height, face.points)))
  const body = bodySkin(size.width, size.height, warped, alpha, faces, recipe, hair, skinClasses)
  const whiten = body
    ? faces.map((face, index) => ({
        points: face.points,
        amount: (recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()).skin.whiten ?? 0,
      }))
    : null
  const out = new Uint8ClampedArray(size.width * size.height * 4)
  for (let i = 0; i < size.width * size.height; i++) {
    const src = rgbAt(warped, i)
    const blurred = rgbAt(blur, i)
    const base = rgbAt(low, i)
    const mid = sub(blurred, base)
    const high = sub(src, blurred)
    let color = src
    faces.forEach((face, index) => {
      const mask = masks[index]
      if (!mask) return
      const adjust = recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()
      color = applyBands(color, base, mid, high, adjust.skin.smooth, adjust.skin.texture, mask.skin[i])
      color = evenChroma(color, base, adjust.skin.even, mask.skin[i])
      color = applyMakeupPixel(
        color,
        adjust.makeup,
        {
          lip: mask.lip[i],
          blush: mask.blush[i],
          shadow: mask.shadow[i],
          teeth: mask.teeth[i],
          eye: mask.eye[i],
          brow: mask.brow[i],
          liner: mask.liner[i],
        },
        high,
      )
    })
    if (body && whiten) {
      const amount = whitenAt(i % size.width, (i / size.width) | 0, whiten)
      if (amount > 0) color = whitenPixel(color, high, amount, body[i] ?? 0)
    }
    color = gradePixel(color, recipe.light)
    out[i * 4] = Math.round(color.r * 255)
    out[i * 4 + 1] = Math.round(color.g * 255)
    out[i * 4 + 2] = Math.round(color.b * 255)
    out[i * 4 + 3] = alpha[i]
  }
  const finished = applyFinish({ width: size.width, height: size.height, rgba: out }, recipe.finish ?? identityFinish())
  const filtered = recipe.filter?.id ? applyFilter(finished, recipe.filter.id, recipe.filter.amount ?? 80, body) : finished
  const healed = healImage(filtered, recipe.spots ?? [])
  const scene = paintScene(healed, faces, recipe)
  return paintBorder(scene, recipe.border ?? null)
}

export function renderExport(source: Image, faces: RenderFace[], recipe: Recipe, hair: Uint8Array | null = null, skinClasses: Uint8Array | null = null): Image {
  const framed = frameImage(source, recipe)
  const offset = frameOffset(source.width, source.height, recipe.frame)
  const shifted = faces.map((face) => ({
    ...face,
    points: face.points.map((point) => ({ x: point.x - offset.x, y: point.y - offset.y })),
    person: cropRaster(face.person, source.width, source.height, framed.width, framed.height, offset),
  }))
  const baked: Recipe = { ...recipe, frame: { turns: 0, flipX: false, crop: null } }
  return renderCpu(
    framed,
    shifted,
    baked,
    cropRaster(hair, source.width, source.height, framed.width, framed.height, offset),
    cropRaster(skinClasses, source.width, source.height, framed.width, framed.height, offset),
  )
}

export function renderPreview(source: Image, faces: RenderFace[], recipe: Recipe, hair: Uint8Array | null = null): Image {
  const full = renderExport(source, faces, recipe, hair)
  const fit = previewPixelSize(full.width, full.height)
  if (fit.width === full.width && fit.height === full.height) return full
  return downscale(full, fit.width, fit.height)
}

function cropRaster(
  mask: Uint8Array | null,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
  offset: { x: number; y: number },
): Uint8Array | null {
  if (!mask) return null
  if (mask.length === width * height) return mask
  if (mask.length !== sourceWidth * sourceHeight) return null
  const out = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = x + offset.x
      const sy = y + offset.y
      if (sx < 0 || sy < 0 || sx >= sourceWidth || sy >= sourceHeight) continue
      out[y * width + x] = mask[sy * sourceWidth + sx]
    }
  }
  return out
}

function downscale(image: Image, width: number, height: number): Image {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor((x / width) * image.width))
      const sy = Math.min(image.height - 1, Math.floor((y / height) * image.height))
      const from = (sy * image.width + sx) * 4
      const at = (y * width + x) * 4
      rgba.set(image.rgba.subarray(from, from + 4), at)
    }
  }
  return { width, height, rgba }
}

export function frameImage(source: Image, recipe: Recipe): Image {
  const size = framedSize(source.width, source.height, recipe.frame)
  const rgba = new Uint8ClampedArray(size.width * size.height * 4)
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const from = sourcePixel(x, y, source.width, source.height, recipe.frame)
      if (!from) continue
      const to = (y * size.width + x) * 4
      const at = (from.y * source.width + from.x) * 4
      rgba.set(source.rgba.subarray(at, at + 4), to)
    }
  }
  return { width: size.width, height: size.height, rgba }
}

function buildMasks(width: number, height: number, points: Point[]): MaskSet {
  const eye = union(width, height, [rasterPolygon(width, height, ring(points, LEFT_EYE)), rasterPolygon(width, height, ring(points, RIGHT_EYE))])
  const soften = (mask: Uint8Array) => featherRegion(mask, width, height, points)
  return {
    skin: skinMask(width, height, points, interocular(points)),
    lip: soften(rasterPolygon(width, height, ring(points, OUTER_LIP))),
    blush: soften(blushMask(width, height, points)),
    shadow: soften(eye),
    teeth: soften(rasterPolygon(width, height, ring(points, INNER_LIP))),
    eye: soften(eye),
    brow: soften(union(width, height, [rasterPolygon(width, height, ring(points, LEFT_BROW)), rasterPolygon(width, height, ring(points, RIGHT_BROW))])),
    liner: soften(linerMask(width, height, points)),
  }
}

function union(width: number, height: number, masks: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(width * height)
  for (const mask of masks) for (let i = 0; i < out.length; i++) if (mask[i]) out[i] = 255
  return out
}

function sample(image: Image, x: number, y: number): Rgb & { a: number } {
  const x0 = Math.max(0, Math.min(image.width - 1, Math.floor(x)))
  const y0 = Math.max(0, Math.min(image.height - 1, Math.floor(y)))
  const x1 = Math.max(0, Math.min(image.width - 1, x0 + 1))
  const y1 = Math.max(0, Math.min(image.height - 1, y0 + 1))
  const tx = x <= 0 || x >= image.width - 1 ? 0 : x - Math.floor(x)
  const ty = y <= 0 || y >= image.height - 1 ? 0 : y - Math.floor(y)
  if (tx === 0 && ty === 0) return read(image, x0, y0)
  const a = read(image, x0, y0)
  const b = read(image, x1, y0)
  const c = read(image, x0, y1)
  const d = read(image, x1, y1)
  return {
    r: lerp(lerp(a.r, b.r, tx), lerp(c.r, d.r, tx), ty),
    g: lerp(lerp(a.g, b.g, tx), lerp(c.g, d.g, tx), ty),
    b: lerp(lerp(a.b, b.b, tx), lerp(c.b, d.b, tx), ty),
    a: Math.round(lerp(lerp(a.a, b.a, tx), lerp(c.a, d.a, tx), ty)),
  }
}

function read(image: Image, x: number, y: number): Rgb & { a: number } {
  const i = (y * image.width + x) * 4
  return { r: image.rgba[i] / 255, g: image.rgba[i + 1] / 255, b: image.rgba[i + 2] / 255, a: image.rgba[i + 3] }
}

function boxBlur(src: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(src.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const sx = Math.min(width - 1, Math.max(0, x + kx))
          const sy = Math.min(height - 1, Math.max(0, y + ky))
          const i = (sy * width + sx) * 3
          r += src[i]
          g += src[i + 1]
          b += src[i + 2]
        }
      }
      const o = (y * width + x) * 3
      out[o] = r / 9
      out[o + 1] = g / 9
      out[o + 2] = b / 9
    }
  }
  return out
}

function bodySkin(
  width: number,
  height: number,
  warped: Float32Array,
  alpha: Uint8Array,
  faces: RenderFace[],
  recipe: Recipe,
  hair: Uint8Array | null,
  skinClasses: Uint8Array | null,
): Uint8Array | null {
  const wants = faces.some((face, index) => ((recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()).skin.whiten ?? 0) > 0)
  const protect = Boolean(recipe.filter?.id && filterById(recipe.filter.id)?.protectSkin)
  if (!wants && !protect) return null
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const color = rgbAt(warped, i)
    rgba[i * 4] = Math.round(Math.min(1, Math.max(0, color.r)) * 255)
    rgba[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, color.g)) * 255)
    rgba[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, color.b)) * 255)
    rgba[i * 4 + 3] = alpha[i] ?? 255
  }
  const mask = new Uint8Array(width * height)
  for (const face of faces) {
    if (face.score < 0.5 || face.points.length < 468) continue
    const part = skinToneMask(width, height, rgba, face.points, face.person, hair, skinClasses)
    for (let i = 0; i < mask.length; i++) if ((part[i] ?? 0) > mask[i]) mask[i] = part[i] ?? 0
  }
  return mask
}

function rgbAt(data: Float32Array, index: number): Rgb {
  const i = index * 3
  return { r: data[i], g: data[i + 1], b: data[i + 2] }
}

function sub(a: Rgb, b: Rgb): Rgb {
  return { r: a.r - b.r, g: a.g - b.g, b: a.b - b.b }
}

function lerp(a: number, b: number, t: number): number {
  return a * (1 - t) + b * t
}
