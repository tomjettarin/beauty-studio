import {
  FACE_OVAL,
  LEFT_BROW,
  LEFT_CHEEK,
  LEFT_EYE,
  LEFT_EYE_OUTER,
  NOSE_LEFT,
  NOSE_RIGHT,
  NOSE_TIP,
  OUTER_LIP,
  RIGHT_BROW,
  RIGHT_CHEEK,
  RIGHT_EYE,
  RIGHT_EYE_OUTER,
  distance,
  interocular,
  type Point,
} from "./topology"

const LEFT_EYE_INNER = 133
const RIGHT_EYE_INNER = 362

export function rasterPolygon(width: number, height: number, polygon: Point[]): Uint8Array {
  const mask = new Uint8Array(width * height)
  if (polygon.length < 3) return mask
  const box = bounds(polygon, width, height)
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      if (inside(x + 0.5, y + 0.5, polygon)) mask[y * width + x] = 255
    }
  }
  return mask
}

export function skinMask(width: number, height: number, points: Point[], interocularPx: number): Uint8Array {
  const mask = rasterPolygon(width, height, ring(points, FACE_OVAL))
  for (const indices of [LEFT_EYE, RIGHT_EYE, OUTER_LIP, LEFT_BROW, RIGHT_BROW]) {
    subtract(mask, rasterPolygon(width, height, ring(points, indices)))
  }
  const nostrils = distance(points[NOSE_LEFT], points[NOSE_RIGHT]) * 0.35
  if (nostrils > 0) {
    subtract(mask, rasterCircle(width, height, points[NOSE_LEFT], nostrils))
    subtract(mask, rasterCircle(width, height, points[NOSE_RIGHT], nostrils))
  }
  const scaled = Number.isFinite(interocularPx) ? interocularPx * 0.02 : 0
  return feather(mask, width, height, Math.max(1, scaled))
}

export function blushMask(width: number, height: number, points: Point[]): Uint8Array {
  const mask = new Uint8Array(width * height)
  const span = Math.max(interocular(points), 0)
  const radius = span * 0.22
  stampDisk(mask, width, height, cheekApple(points, LEFT_CHEEK, -1), radius)
  stampDisk(mask, width, height, cheekApple(points, RIGHT_CHEEK, 1), radius)
  subtract(mask, rasterCircle(width, height, points[NOSE_TIP], span * 0.22))
  subtract(mask, rasterCircle(width, height, points[NOSE_LEFT], span * 0.12))
  subtract(mask, rasterCircle(width, height, points[NOSE_RIGHT], span * 0.12))
  subtract(mask, rasterPolygon(width, height, ring(points, OUTER_LIP)))
  subtract(mask, rasterPolygon(width, height, ring(points, LEFT_EYE)))
  subtract(mask, rasterPolygon(width, height, ring(points, RIGHT_EYE)))
  return mask
}

function cheekApple(points: Point[], index: number, side: -1 | 1): Point {
  const span = Math.max(interocular(points), 1)
  const cheek = points[index] ?? { x: 0, y: 0 }
  return { x: cheek.x + side * span * 0.16, y: cheek.y + span * 0.48 }
}

export function linerMask(width: number, height: number, points: Point[]): Uint8Array {
  const mask = new Uint8Array(width * height)
  strokeUpperLid(mask, width, height, points, LEFT_EYE, LEFT_EYE_OUTER, LEFT_EYE_INNER)
  strokeUpperLid(mask, width, height, points, RIGHT_EYE, RIGHT_EYE_OUTER, RIGHT_EYE_INNER)
  return mask
}

export function featherRegion(mask: Uint8Array, width: number, height: number, points: Point[]): Uint8Array {
  return feather(mask, width, height, Math.max(0, interocular(points) * 0.01))
}

export function feather(mask: Uint8Array, width: number, height: number, sigmaPx: number): Uint8Array {
  if (sigmaPx < 0.5) return mask.slice()
  const radius = Math.max(1, Math.ceil(sigmaPx * 3))
  const kernel = gaussianKernel(sigmaPx, radius)
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const x = i % width
    const y = (i / width) | 0
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  const out = new Uint8Array(mask.length)
  if (x1 < 0) return out
  x0 = Math.max(0, x0 - radius)
  y0 = Math.max(0, y0 - radius)
  x1 = Math.min(width - 1, x1 + radius)
  y1 = Math.min(height - 1, y1 + radius)
  const horizontal = new Float32Array(mask.length)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let sum = 0
      let weight = 0
      for (let k = -radius; k <= radius; k++) {
        const sx = Math.min(width - 1, Math.max(0, x + k))
        const w = kernel[k + radius] ?? 0
        sum += (mask[y * width + sx] ?? 0) * w
        weight += w
      }
      horizontal[y * width + x] = weight === 0 ? 0 : sum / weight
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let sum = 0
      let weight = 0
      for (let k = -radius; k <= radius; k++) {
        const sy = Math.min(height - 1, Math.max(0, y + k))
        const w = kernel[k + radius] ?? 0
        sum += horizontal[sy * width + x] * w
        weight += w
      }
      out[y * width + x] = Math.round(sum / weight)
    }
  }
  return out
}

export function ring(points: Point[], indices: readonly number[]): Point[] {
  return indices.map((index) => points[index] ?? { x: 0, y: 0 })
}

function subtract(target: Uint8Array, cut: Uint8Array) {
  for (let i = 0; i < target.length; i++) if (cut[i]) target[i] = 0
}

function rasterCircle(width: number, height: number, center: Point, radius: number): Uint8Array {
  const mask = new Uint8Array(width * height)
  if (radius <= 0) return mask
  const box = bounds([{ x: center.x - radius, y: center.y - radius }, { x: center.x + radius, y: center.y + radius }], width, height)
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      if (Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y) <= radius) mask[y * width + x] = 255
    }
  }
  return mask
}

function bounds(points: Point[], width: number, height: number): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = width
  let y0 = height
  let x1 = 0
  let y1 = 0
  for (const point of points) {
    x0 = Math.min(x0, Math.floor(point.x))
    y0 = Math.min(y0, Math.floor(point.y))
    x1 = Math.max(x1, Math.ceil(point.x))
    y1 = Math.max(y1, Math.ceil(point.y))
  }
  return {
    x0: Math.max(0, Math.min(width - 1, x0)),
    y0: Math.max(0, Math.min(height - 1, y0)),
    x1: Math.max(0, Math.min(width - 1, x1)),
    y1: Math.max(0, Math.min(height - 1, y1)),
  }
}

function inside(x: number, y: number, polygon: Point[]): boolean {
  let hit = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j]
    const b = polygon[i]
    const crosses = a.y > y !== b.y > y
    if (!crosses) continue
    const xAt = ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    if (x < xAt) hit = !hit
  }
  return hit
}

function strokeUpperLid(
  mask: Uint8Array,
  width: number,
  height: number,
  points: Point[],
  eye: readonly number[],
  outer: number,
  inner: number,
) {
  const polygon = ring(points, eye)
  const mid = polygon.reduce((sum, point) => sum + point.y, 0) / polygon.length
  const upper = polygon.filter((point) => point.y <= mid)
  const thickness = distance(points[outer], points[inner]) * 0.02
  if (upper.length === 1) {
    stampDisk(mask, width, height, upper[0], thickness / 2)
    return
  }
  for (let i = 0; i < upper.length - 1; i++) stampSegment(mask, width, height, upper[i], upper[i + 1], thickness / 2)
}

function stampDisk(mask: Uint8Array, width: number, height: number, center: Point, radius: number) {
  if (radius <= 0) return
  const x0 = Math.max(0, Math.floor(center.x - radius))
  const x1 = Math.min(width - 1, Math.ceil(center.x + radius))
  const y0 = Math.max(0, Math.floor(center.y - radius))
  const y1 = Math.min(height - 1, Math.ceil(center.y + radius))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y) <= radius) mask[y * width + x] = 255
    }
  }
}

function stampSegment(mask: Uint8Array, width: number, height: number, a: Point, b: Point, radius: number) {
  if (radius <= 0) return
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius))
  const x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + radius))
  const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius))
  const y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + radius))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (segmentDistance(x + 0.5, y + 0.5, a, b) <= radius) mask[y * width + x] = 255
    }
  }
}

function segmentDistance(x: number, y: number, a: Point, b: Point): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const len2 = abx * abx + aby * aby
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / len2))
  return Math.hypot(x - (a.x + abx * t), y - (a.y + aby * t))
}

function gaussianKernel(sigma: number, radius: number): Float32Array {
  const kernel = new Float32Array(radius * 2 + 1)
  for (let i = -radius; i <= radius; i++) kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma))
  return kernel
}
