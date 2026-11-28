import { paintBorder } from "./border"
import { framedSize, sourcePixel } from "./frame"
import { healImage } from "./heal"
import { paintScene } from "./overlay"
import { applyFilter } from "./filters"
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
import { blurRadius, scaleShape, shapeGain, warpStride } from "./interactive"
import { scaleLiquify, warpField } from "./warp"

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

export type RasterCache = {
  key: string
  warped: Float32Array
  blur: Float32Array
  low: Float32Array
  alpha: Uint8Array
  masks: (MaskSet | null)[]
  body: Uint8Array | null
  cover: Uint8Array
  maskWidth: number
  maskHeight: number
  tone: Rgb | null
  skinBytes: Uint8Array | null
  bodyBytes: Uint8Array | null
  srcBytes: Uint8ClampedArray | null
  lowBytes: Uint8ClampedArray | null
  blurBytes: Uint8ClampedArray | null
  width: number
  height: number
}

export type RasterSlot = { current: RasterCache | null }

export function renderCpu(
  source: Image,
  faces: RenderFace[],
  recipe: Recipe,
  hair: Uint8Array | null = null,
  skinClasses: Uint8Array | null = null,
  slot: RasterSlot | null = null,
): Image {
  const raster = prepareRaster(source, faces, recipe, hair, skinClasses, slot, false)
  return compositeRaster(raster, faces, recipe)
}

export function prepareRaster(
  source: Image,
  faces: RenderFace[],
  recipe: Recipe,
  hair: Uint8Array | null,
  skinClasses: Uint8Array | null,
  slot: RasterSlot | null,
  wantBytes: boolean,
): RasterCache {
  const size = framedSize(source.width, source.height, recipe.frame)
  const key = rasterKey(source, size.width, size.height, faces, recipe, hair, skinClasses)
  const hit = slot?.current
  if (hit && hit.key === key && hit.width === size.width && hit.height === size.height) {
    if (wantBytes && !hit.srcBytes) fillBytes(hit)
    return hit
  }
  const framed = recolorHair(identityFrame(recipe) ? source : frameImage(source, recipe), hair, recipe.hair?.hex ?? "#000000", recipe.hair?.amount ?? 0)
  const pulled = warpImage(framed, size.width, size.height, faces, recipe)
  const radius = blurRadius(largestIod(faces))
  const blur = softBlur(pulled.warped, size.width, size.height, radius)
  const low = softBlur(pulled.warped, size.width, size.height, radius * 2)
  const built = buildLayers(size.width, size.height, pulled.warped, pulled.alpha, faces, hair, skinClasses)
  const raster: RasterCache = {
    key,
    warped: pulled.warped,
    blur,
    low,
    alpha: pulled.alpha,
    masks: built.masks,
    body: built.body,
    cover: paintCover(built.masks, built.maskWidth * built.maskHeight),
    maskWidth: built.maskWidth,
    maskHeight: built.maskHeight,
    tone: built.tone,
    skinBytes: null,
    bodyBytes: null,
    srcBytes: null,
    lowBytes: null,
    blurBytes: null,
    width: size.width,
    height: size.height,
  }
  if (wantBytes) fillBytes(raster)
  if (slot) slot.current = raster
  return raster
}

function compositeRaster(raster: RasterCache, faces: RenderFace[], recipe: Recipe): Image {
  const width = raster.width
  const height = raster.height
  const whiten = raster.body
    ? faces.map((face, index) => ({
        points: face.points,
        amount: (recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()).skin.whiten ?? 0,
      }))
    : null
  const out = new Uint8ClampedArray(width * height * 4)
  const local = gradeIsLocal(recipe)
  const whitening = whiten?.some((face) => face.amount > 0) ?? false
  const maskSame = raster.maskWidth === width && raster.maskHeight === height
  for (let i = 0; i < width * height; i++) {
    const src = rgbAt(raster.warped, i)
    const mi = maskSame ? i : maskIndex(i, width, height, raster.maskWidth, raster.maskHeight)
    if (local && !raster.cover[mi] && !(whitening && (raster.body?.[mi] ?? 0) > 0)) {
      out[i * 4] = Math.round(Math.min(1, Math.max(0, src.r)) * 255)
      out[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, src.g)) * 255)
      out[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, src.b)) * 255)
      out[i * 4 + 3] = raster.alpha[i] ?? 0
      continue
    }
    const blurred = rgbAt(raster.blur, i)
    const base = rgbAt(raster.low, i)
    const mid = sub(blurred, base)
    const high = sub(src, blurred)
    let color = src
    faces.forEach((face, index) => {
      const mask = raster.masks[index]
      if (!mask) return
      const adjust = recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()
      color = applyBands(color, base, mid, high, adjust.skin.smooth, adjust.skin.texture, mask.skin[mi] ?? 0)
      color = evenChroma(color, base, adjust.skin.even, mask.skin[mi] ?? 0)
      color = applyMakeupPixel(
        color,
        adjust.makeup,
        {
          lip: mask.lip[mi] ?? 0,
          blush: mask.blush[mi] ?? 0,
          shadow: mask.shadow[mi] ?? 0,
          teeth: mask.teeth[mi] ?? 0,
          eye: mask.eye[mi] ?? 0,
          brow: mask.brow[mi] ?? 0,
          liner: mask.liner[mi] ?? 0,
        },
        high,
      )
    })
    if (raster.body && whiten) {
      const amount = whitenAt(i % width, (i / width) | 0, whiten)
      if (amount > 0) color = whitenPixel(color, high, amount, raster.body[mi] ?? 0, raster.tone)
    }
    color = gradePixel(color, recipe.light)
    out[i * 4] = Math.round(Math.min(1, Math.max(0, color.r)) * 255)
    out[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, color.g)) * 255)
    out[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, color.b)) * 255)
    out[i * 4 + 3] = raster.alpha[i] ?? 0
  }
  const finished = applyFinish({ width, height, rgba: out }, recipe.finish ?? identityFinish())
  const filtered = recipe.filter?.id ? applyFilter(finished, recipe.filter.id, recipe.filter.amount ?? 80, raster.body) : finished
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

function gradeIsLocal(recipe: Recipe): boolean {
  const light = recipe.light
  if (light.exposure !== 0 || light.contrast !== 0 || light.warmth !== 0 || light.saturation !== 0) return false
  if (recipe.filter?.id) return false
  const finish = recipe.finish
  if (finish && (finish.hue !== 0 || finish.clarity !== 0 || finish.sharpen !== 0 || finish.vignette !== 0 || finish.grain !== 0 || finish.mono !== 0 || finish.lut || finish.cube)) return false
  if (finish?.bands && Object.values(finish.bands).some((band) => band.hue !== 0 || band.sat !== 0 || band.light !== 0)) return false
  if (finish?.curves && (["r", "g", "b"] as const).some((key) => finish.curves?.[key].some((value, index) => value !== index * 25))) return false
  if ((recipe.spots ?? []).length > 0 || recipe.border) return false
  if ((recipe.stickers ?? []).length > 0 || (recipe.texts ?? []).length > 0) return false
  if (recipe.backgroundBlur !== 0 || recipe.backgroundHex || recipe.backgroundClear || recipe.backgroundPhoto) return false
  return true
}

function identityFrame(recipe: Recipe): boolean {
  return recipe.frame.turns === 0 && !recipe.frame.flipX && recipe.frame.crop === null
}

function paintCover(masks: (MaskSet | null)[], count: number): Uint8Array {
  const out = new Uint8Array(count)
  for (const mask of masks) {
    if (!mask) continue
    for (let i = 0; i < count; i++) {
      if ((mask.skin[i] ?? 0) > 0 || (mask.lip[i] ?? 0) > 0 || (mask.blush[i] ?? 0) > 0 || (mask.shadow[i] ?? 0) > 0 || (mask.teeth[i] ?? 0) > 0 || (mask.eye[i] ?? 0) > 0 || (mask.brow[i] ?? 0) > 0 || (mask.liner[i] ?? 0) > 0) out[i] = 1
    }
  }
  return out
}

function buildLayers(
  width: number,
  height: number,
  warped: Float32Array,
  alpha: Uint8Array,
  faces: RenderFace[],
  hair: Uint8Array | null,
  skinClasses: Uint8Array | null,
): { masks: (MaskSet | null)[]; body: Uint8Array | null; maskWidth: number; maskHeight: number; tone: Rgb | null } {
  const long = Math.max(width, height)
  const scale = long <= 1800 ? 1 : long / 1600
  const sw = Math.max(1, Math.round(width / scale))
  const sh = Math.max(1, Math.round(height / scale))
  const smallFaces = scale === 1 ? faces : faces.map((face) => ({ ...face, points: face.points.map((point) => ({ x: point.x / scale, y: point.y / scale })) }))
  const masks = smallFaces.map((face) => (face.score < 0.5 ? null : buildMasks(sw, sh, face.points)))
  const layer = scale === 1 ? warped : downFloat(warped, width, height, sw, sh)
  const layerAlpha = scale === 1 ? alpha : downAlpha(alpha, width, height, sw, sh)
  const hairSmall = scaleMaskTo(hair, width, height, sw, sh)
  const classSmall = scaleMaskTo(skinClasses, width, height, sw, sh)
  const personSmall = scale === 1 ? null : smallFaces.map((face) => scaleMaskTo(face.person, width, height, sw, sh))
  const bodyFaces = personSmall ? smallFaces.map((face, index) => ({ ...face, person: personSmall[index] ?? null })) : smallFaces
  const bodySmall = bodySkin(sw, sh, layer, layerAlpha, bodyFaces, hairSmall, classSmall)
  return { masks, body: bodySmall, maskWidth: sw, maskHeight: sh, tone: faceTone(layer, masks) }
}

function maskIndex(index: number, width: number, height: number, maskWidth: number, maskHeight: number): number {
  const x = index % width
  const y = (index / width) | 0
  const mx = Math.min(maskWidth - 1, Math.floor(((x + 0.5) * maskWidth) / width))
  const my = Math.min(maskHeight - 1, Math.floor(((y + 0.5) * maskHeight) / height))
  return my * maskWidth + mx
}

function scaleMaskTo(mask: Uint8Array | null, width: number, height: number, sw: number, sh: number): Uint8Array | null {
  if (!mask || mask.length !== width * height) return mask
  if (sw === width && sh === height) return mask
  return downsampleMask(mask, width, height, sw, sh)
}

function downsampleMask(mask: Uint8Array, width: number, height: number, sw: number, sh: number): Uint8Array {
  const out = new Uint8Array(sw * sh)
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / sh))
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / sw))
      out[y * sw + x] = mask[sy * width + sx] ?? 0
    }
  }
  return out
}

function downFloat(src: Float32Array, width: number, height: number, sw: number, sh: number): Float32Array {
  const out = new Float32Array(sw * sh * 3)
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / sh))
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / sw))
      const from = (sy * width + sx) * 3
      const to = (y * sw + x) * 3
      out[to] = src[from] ?? 0
      out[to + 1] = src[from + 1] ?? 0
      out[to + 2] = src[from + 2] ?? 0
    }
  }
  return out
}

function downAlpha(src: Uint8Array, width: number, height: number, sw: number, sh: number): Uint8Array {
  const out = new Uint8Array(sw * sh)
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / sh))
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / sw))
      out[y * sw + x] = src[sy * width + sx] ?? 0
    }
  }
  return out
}

function softBlur(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const span = Math.max(1, Math.round(radius))
  if (span <= 6) return boxBlur(src, width, height, span)
  const scale = Math.max(2, Math.min(24, Math.round(span / 6)))
  const sw = Math.max(1, Math.round(width / scale))
  const sh = Math.max(1, Math.round(height / scale))
  const small = downFloat(src, width, height, sw, sh)
  const blurred = boxBlur(small, sw, sh, Math.max(1, Math.round(span / scale)))
  const out = new Float32Array(src.length)
  for (let y = 0; y < height; y++) {
    const gy = Math.min(sh - 1, ((y + 0.5) * sh) / height)
    const y0 = Math.min(sh - 1, Math.max(0, Math.floor(gy)))
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = gy - y0
    for (let x = 0; x < width; x++) {
      const gx = Math.min(sw - 1, ((x + 0.5) * sw) / width)
      const x0 = Math.min(sw - 1, Math.max(0, Math.floor(gx)))
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = gx - x0
      const a = (y0 * sw + x0) * 3
      const b = (y0 * sw + x1) * 3
      const c = (y1 * sw + x0) * 3
      const d = (y1 * sw + x1) * 3
      const at = (y * width + x) * 3
      for (let channel = 0; channel < 3; channel++) {
        const top = (blurred[a + channel] ?? 0) * (1 - tx) + (blurred[b + channel] ?? 0) * tx
        const bottom = (blurred[c + channel] ?? 0) * (1 - tx) + (blurred[d + channel] ?? 0) * tx
        out[at + channel] = top * (1 - ty) + bottom * ty
      }
    }
  }
  return out
}

function warpImage(framed: Image, width: number, height: number, faces: RenderFace[], recipe: Recipe): { warped: Float32Array; alpha: Uint8Array } {
  const warped = new Float32Array(width * height * 3)
  const alpha = new Uint8Array(width * height)
  const brushes = scaleLiquify(recipe.liquify ?? [], width, height)
  const active = faces.flatMap((face, index) => {
    if (face.score < 0.5) return []
    const adjust = recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()
    const shape = scaleShape(adjust.shape, shapeGain(interocular(face.points), height))
    if (shapeIdle(shape) && brushes.length === 0) return []
    return [{ points: face.points, shape, person: face.person }]
  })
  if (active.length === 0 && brushes.length === 0) {
    const count = width * height
    for (let i = 0; i < count; i++) {
      const at = i * 4
      const slot = i * 3
      warped[slot] = (framed.rgba[at] ?? 0) / 255
      warped[slot + 1] = (framed.rgba[at + 1] ?? 0) / 255
      warped[slot + 2] = (framed.rgba[at + 2] ?? 0) / 255
      alpha[i] = framed.rgba[at + 3] ?? 0
    }
    return { warped, alpha }
  }
  const stride = warpStride(width, height)
  const field = warpField(width, height, active, stride, brushes)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pull = fieldAt(field, x, y, stride)
      const color = sample(framed, x + pull.dx, y + pull.dy)
      const slot = (y * width + x) * 3
      warped[slot] = color.r
      warped[slot + 1] = color.g
      warped[slot + 2] = color.b
      alpha[y * width + x] = color.a
    }
  }
  return { warped, alpha }
}

function fieldAt(field: { cols: number; rows: number; data: Float32Array }, x: number, y: number, stride: number): { dx: number; dy: number } {
  const gx = x / stride
  const gy = y / stride
  const x0 = Math.min(field.cols - 1, Math.max(0, Math.floor(gx)))
  const y0 = Math.min(field.rows - 1, Math.max(0, Math.floor(gy)))
  const x1 = Math.min(field.cols - 1, x0 + 1)
  const y1 = Math.min(field.rows - 1, y0 + 1)
  const tx = Math.min(1, Math.max(0, gx - Math.floor(gx)))
  const ty = Math.min(1, Math.max(0, gy - Math.floor(gy)))
  const at = (col: number, row: number) => {
    const index = (row * field.cols + col) * 2
    return [field.data[index] ?? 0, field.data[index + 1] ?? 0]
  }
  const a = at(x0, y0)
  const b = at(x1, y0)
  const c = at(x0, y1)
  const d = at(x1, y1)
  return {
    dx: (a[0] * (1 - tx) + b[0] * tx) * (1 - ty) + (c[0] * (1 - tx) + d[0] * tx) * ty,
    dy: (a[1] * (1 - tx) + b[1] * tx) * (1 - ty) + (c[1] * (1 - tx) + d[1] * tx) * ty,
  }
}

function shapeIdle(shape: FaceAdjust["shape"]): boolean {
  return shape.jaw === 0 && shape.cheek === 0 && shape.chin === 0 && shape.forehead === 0 && shape.nose === 0 && shape.eye === 0 && shape.lip === 0
}

function largestIod(faces: RenderFace[]): number {
  let iod = 0
  for (const face of faces) {
    if (face.score < 0.5) continue
    iod = Math.max(iod, interocular(face.points))
  }
  return iod
}

function faceTone(warped: Float32Array, masks: (MaskSet | null)[]): Rgb | null {
  let red = 0
  let green = 0
  let blue = 0
  let count = 0
  for (const mask of masks) {
    if (!mask) continue
    for (let i = 0; i < mask.skin.length; i++) {
      if ((mask.skin[i] ?? 0) < 200) continue
      const color = rgbAt(warped, i)
      red += color.r
      green += color.g
      blue += color.b
      count += 1
    }
  }
  if (count < 8) return null
  return whitenPixel({ r: red / count, g: green / count, b: blue / count }, { r: 0, g: 0, b: 0 }, 100, 255)
}

function fillBytes(raster: RasterCache): void {
  const count = raster.width * raster.height
  raster.srcBytes = planeBytes(raster.warped, raster.alpha, count)
  raster.lowBytes = planeBytes(raster.low, raster.alpha, count)
  raster.blurBytes = planeBytes(raster.blur, raster.alpha, count)
  const maskCount = raster.maskWidth * raster.maskHeight
  raster.skinBytes = unionSkin(raster.masks, maskCount)
  raster.bodyBytes = raster.body ?? new Uint8Array(maskCount)
}

function planeBytes(data: Float32Array, alpha: Uint8Array, count: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(count * 4)
  for (let i = 0; i < count; i++) {
    const slot = i * 3
    const at = i * 4
    out[at] = byteChannel(data[slot] ?? 0)
    out[at + 1] = byteChannel(data[slot + 1] ?? 0)
    out[at + 2] = byteChannel(data[slot + 2] ?? 0)
    out[at + 3] = alpha[i] ?? 255
  }
  return out
}

function unionSkin(masks: (MaskSet | null)[], count: number): Uint8Array {
  const out = new Uint8Array(count)
  for (const mask of masks) {
    if (!mask) continue
    for (let i = 0; i < count; i++) if ((mask.skin[i] ?? 0) > out[i]) out[i] = mask.skin[i] ?? 0
  }
  return out
}

function byteChannel(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 255)
}

function rasterKey(source: Image, width: number, height: number, faces: RenderFace[], recipe: Recipe, hair: Uint8Array | null, skinClasses: Uint8Array | null): string {
  const frame = recipe.frame
  const crop = frame.crop
  const parts = [
    width,
    height,
    source.width,
    source.height,
    stamp(source.rgba),
    frame.turns,
    frame.flipX ? 1 : 0,
    crop?.x ?? 0,
    crop?.y ?? 0,
    crop?.w ?? 0,
    crop?.h ?? 0,
    recipe.hair?.hex ?? "",
    recipe.hair?.amount ?? 0,
    hair ? stamp(hair) : 0,
    skinClasses ? stamp(skinClasses) : 0,
    JSON.stringify(recipe.liquify ?? []),
  ]
  faces.forEach((face, index) => {
    const shape = (recipe.faces[index] ?? face.adjust ?? identityFaceAdjust()).shape
    parts.push(face.score, pointHash(face.points), face.person ? stamp(face.person) : 0, shape.jaw, shape.cheek, shape.chin, shape.forehead, shape.nose, shape.eye, shape.lip)
  })
  return parts.join("|")
}

function pointHash(points: { x: number; y: number }[]): number {
  let hash = points.length
  for (const point of points) hash = (Math.imul(hash, 33) + Math.round(point.x * 10) + Math.round(point.y * 17)) | 0
  return hash
}

function stamp(data: Uint8Array | Uint8ClampedArray): number {
  let hash = data.length
  const step = Math.max(1, Math.floor(data.length / 32))
  for (let i = 0; i < data.length; i += step) hash = (Math.imul(hash, 33) + (data[i] ?? 0)) | 0
  return hash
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

function boxBlur(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const span = Math.max(0, radius)
  if (span === 0) return src
  const horizontal = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  blurRows(src, horizontal, width, height, span)
  blurColumns(horizontal, out, width, height, span)
  return out
}

function blurRows(src: Float32Array, dst: Float32Array, width: number, height: number, radius: number): void {
  const norm = radius * 2 + 1
  for (let y = 0; y < height; y++) {
    const row = y * width
    let red = 0
    let green = 0
    let blue = 0
    for (let k = -radius; k <= radius; k++) {
      const sample = (row + Math.min(width - 1, Math.max(0, k))) * 3
      red += src[sample] ?? 0
      green += src[sample + 1] ?? 0
      blue += src[sample + 2] ?? 0
    }
    for (let x = 0; x < width; x++) {
      const at = (row + x) * 3
      dst[at] = red / norm
      dst[at + 1] = green / norm
      dst[at + 2] = blue / norm
      const remove = (row + Math.min(width - 1, Math.max(0, x - radius))) * 3
      const add = (row + Math.min(width - 1, Math.max(0, x + radius + 1))) * 3
      red += (src[add] ?? 0) - (src[remove] ?? 0)
      green += (src[add + 1] ?? 0) - (src[remove + 1] ?? 0)
      blue += (src[add + 2] ?? 0) - (src[remove + 2] ?? 0)
    }
  }
}

function blurColumns(src: Float32Array, dst: Float32Array, width: number, height: number, radius: number): void {
  const norm = radius * 2 + 1
  for (let x = 0; x < width; x++) {
    let red = 0
    let green = 0
    let blue = 0
    for (let k = -radius; k <= radius; k++) {
      const sample = (Math.min(height - 1, Math.max(0, k)) * width + x) * 3
      red += src[sample] ?? 0
      green += src[sample + 1] ?? 0
      blue += src[sample + 2] ?? 0
    }
    for (let y = 0; y < height; y++) {
      const at = (y * width + x) * 3
      dst[at] = red / norm
      dst[at + 1] = green / norm
      dst[at + 2] = blue / norm
      const remove = (Math.min(height - 1, Math.max(0, y - radius)) * width + x) * 3
      const add = (Math.min(height - 1, Math.max(0, y + radius + 1)) * width + x) * 3
      red += (src[add] ?? 0) - (src[remove] ?? 0)
      green += (src[add + 1] ?? 0) - (src[remove + 1] ?? 0)
      blue += (src[add + 2] ?? 0) - (src[remove + 2] ?? 0)
    }
  }
}

function bodySkin(
  width: number,
  height: number,
  warped: Float32Array,
  alpha: Uint8Array,
  faces: RenderFace[],
  hair: Uint8Array | null,
  skinClasses: Uint8Array | null,
): Uint8Array | null {
  if (!faces.some((face) => face.score >= 0.5 && face.points.length >= 468)) return null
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
