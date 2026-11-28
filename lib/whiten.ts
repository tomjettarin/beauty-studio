import { feather, rasterPolygon, ring } from "./mask"
import { luma, type Rgb } from "./skin"
import { FACE_OVAL, LEFT_BROW, LEFT_EYE, NOSE_TIP, OUTER_LIP, RIGHT_BROW, RIGHT_EYE, interocular, type Point } from "./topology"

export const SKIN_CLASS_BODY = 2
export const SKIN_CLASS_FACE = 3

export const WHITEN_LIFT = 0.34
export const WHITEN_CHROMA_MIX = 0.72

export function whitenPixel(src: Rgb, high: Rgb, amount: number, mask: number, target?: Rgb | null): Rgb {
  if (amount <= 0 || mask <= 0) return src
  const cover = Math.min(1, mask / 255)
  const strength = Math.min(1, amount / 100)
  const low = { r: src.r - high.r, g: src.g - high.g, b: src.b - high.b }
  const y = luma(low)
  let bell = 4 * y * (1 - y)
  if (y > 0.72) bell *= Math.max(0, 1 - (y - 0.72) / 0.28)
  const lift = strength * WHITEN_LIFT * bell
  let r = low.r + lift
  let g = low.g + lift
  let b = low.b + lift
  if (target) {
    const mixed = luma({ r, g, b })
    const tone = luma(target)
    const blend = strength * WHITEN_CHROMA_MIX
    r = mixed + (r - mixed) * (1 - blend) + (target.r - tone) * blend
    g = mixed + (g - mixed) * (1 - blend) + (target.g - tone) * blend
    b = mixed + (b - mixed) * (1 - blend) + (target.b - tone) * blend
  } else {
    const yellow = ((r + g) * 0.5 - b) * strength * 0.4
    g -= yellow * 0.7
    b += yellow * 0.5
    r += yellow * 0.18
    const y2 = luma({ r, g, b })
    const keep = 1 - strength * 0.1
    r = y2 + (r - y2) * keep
    g = y2 + (g - y2) * keep
    b = y2 + (b - y2) * keep
  }
  r = knee(r, low.r)
  g = knee(g, low.g)
  b = knee(b, low.b)
  const next = { r: clamp(r + high.r), g: clamp(g + high.g), b: clamp(b + high.b) }
  return {
    r: src.r * (1 - cover) + next.r * cover,
    g: src.g * (1 - cover) + next.g * cover,
    b: src.b * (1 - cover) + next.b * cover,
  }
}

export function whitenAt(x: number, y: number, faces: { points: Point[]; amount: number }[]): number {
  let weighted = 0
  let weight = 0
  for (const face of faces) {
    const nose = face.points[NOSE_TIP]
    if (!nose) continue
    const sigma = Math.max(12, interocular(face.points) * 2.6)
    const dx = x - nose.x
    const dy = y - nose.y
    const influence = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))
    weighted += face.amount * influence
    weight += influence
  }
  return weight <= 0 ? 0 : weighted / weight
}

export function skinToneMask(
  width: number,
  height: number,
  rgba: Uint8ClampedArray,
  points: Point[],
  person: Uint8Array | null,
  hair: Uint8Array | null,
  classes: Uint8Array | null,
): Uint8Array {
  const empty = new Uint8Array(width * height)
  if (points.length < 468) return empty
  const oval = rasterPolygon(width, height, ring(points, FACE_OVAL))
  const blocked = featureMask(width, height, points)
  const sample = sampleSkin(width, height, rgba, oval, blocked)
  if (!sample) return empty
  const hard = new Uint8Array(width * height)
  const useClass = classes !== null && classes.length === width * height
  const usePerson = person !== null && person.length === width * height
  const useHair = hair !== null && hair.length === width * height
  const nose = points[NOSE_TIP]
  const noseIndex = nose
    ? Math.min(height - 1, Math.max(0, Math.round(nose.y))) * width + Math.min(width - 1, Math.max(0, Math.round(nose.x)))
    : -1
  let personHits = 0
  if (usePerson && person) {
    for (let i = 0; i < person.length; i++) if ((person[i] ?? 0) > 0) personHits += 1
  }
  // A mask on almost every pixel is the failed all-zero class, not a person.
  const trustPerson = usePerson && personHits < person.length * 0.85 && (person?.[noseIndex] ?? 0) > 0
  const trustHair = useHair && (hair?.[noseIndex] ?? 0) <= 96
  const trustClass = useClass && isSkinClass(classes?.[noseIndex] ?? 0)
  const reach = trustPerson || trustClass ? Number.POSITIVE_INFINITY : Math.max(12, interocular(points) * 2.6) * 3.2
  const near = (index: number) => {
    if (!Number.isFinite(reach)) return true
    const x = index % width
    const y = (index / width) | 0
    const dx = x - (nose?.x ?? 0)
    const dy = y - (nose?.y ?? 0)
    return dx * dx + dy * dy <= reach * reach
  }
  for (let i = 0; i < hard.length; i++) {
    if (blocked[i] || !near(i)) continue
    if (trustHair && (hair?.[i] ?? 0) > 96) continue
    if (trustPerson && (person?.[i] ?? 0) === 0) continue
    if (trustClass && !isSkinClass(classes?.[i] ?? 0)) continue
    const at = i * 4
    const pixel = { r: (rgba[at] ?? 0) / 255, g: (rgba[at + 1] ?? 0) / 255, b: (rgba[at + 2] ?? 0) / 255 }
    hard[i] = skinWeight(pixel, sample)
  }
  const soft = feather(hard, width, height, 2)
  for (let i = 0; i < soft.length; i++) {
    if (!near(i) || blocked[i] || (trustHair && (hair?.[i] ?? 0) > 96)) soft[i] = 0
    else if (trustPerson && (person?.[i] ?? 0) === 0) soft[i] = 0
    else if (trustClass && !isSkinClass(classes?.[i] ?? 0)) soft[i] = 0
  }
  return soft
}

function isSkinClass(value: number): boolean {
  return value === SKIN_CLASS_BODY || value === SKIN_CLASS_FACE
}

function featureMask(width: number, height: number, points: Point[]): Uint8Array {
  const out = new Uint8Array(width * height)
  for (const indices of [LEFT_EYE, RIGHT_EYE, OUTER_LIP, LEFT_BROW, RIGHT_BROW]) {
    const part = rasterPolygon(width, height, ring(points, indices))
    for (let i = 0; i < out.length; i++) if (part[i]) out[i] = 255
  }
  return out
}

function sampleSkin(width: number, height: number, rgba: Uint8ClampedArray, oval: Uint8Array, blocked: Uint8Array): { cr: number; cb: number } | null {
  let cr = 0
  let cb = 0
  let count = 0
  for (let i = 0; i < oval.length; i++) {
    if (!oval[i] || blocked[i]) continue
    const at = i * 4
    const pixel = { r: (rgba[at] ?? 0) / 255, g: (rgba[at + 1] ?? 0) / 255, b: (rgba[at + 2] ?? 0) / 255 }
    const y = luma(pixel)
    cr += pixel.r - y
    cb += pixel.b - y
    count += 1
  }
  if (count < 8) return null
  return { cr: cr / count, cb: cb / count }
}

function skinWeight(pixel: Rgb, sample: { cr: number; cb: number }): number {
  if (pixel.b > pixel.r + 0.12 && pixel.b > pixel.g + 0.05) return 0
  const y = luma(pixel)
  const distance = Math.hypot(pixel.r - y - sample.cr, pixel.b - y - sample.cb)
  if (distance >= 0.18) return 0
  if (distance <= 0.08) return 255
  return Math.round(255 * (1 - (distance - 0.08) / 0.1))
}

function knee(value: number, original: number): number {
  const cap = original >= 0.97 ? 1 : 0.96 + original * 0.02
  return Math.min(cap, Math.max(0, value))
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}
