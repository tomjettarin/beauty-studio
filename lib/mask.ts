import {
  FACE_OVAL,
  LEFT_BROW,
  LEFT_EYE,
  NOSE_LEFT,
  NOSE_RIGHT,
  OUTER_LIP,
  RIGHT_BROW,
  RIGHT_EYE,
  distance,
  type Point,
} from "./topology"

export function rasterPolygon(width: number, height: number, polygon: Point[]): Uint8Array {
  const mask = new Uint8Array(width * height)
  if (polygon.length < 3) return mask
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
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

export function feather(mask: Uint8Array, width: number, height: number, sigmaPx: number): Uint8Array {
  if (sigmaPx < 0.5) return mask.slice()
  const radius = Math.max(1, Math.ceil(sigmaPx * 3))
  const kernel = gaussianKernel(sigmaPx, radius)
  const horizontal = new Float32Array(mask.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let weight = 0
      for (let k = -radius; k <= radius; k++) {
        const sx = Math.min(width - 1, Math.max(0, x + k))
        const w = kernel[k + radius]
        sum += mask[y * width + sx] * w
        weight += w
      }
      horizontal[y * width + x] = sum / weight
    }
  }
  const out = new Uint8Array(mask.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let weight = 0
      for (let k = -radius; k <= radius; k++) {
        const sy = Math.min(height - 1, Math.max(0, y + k))
        const w = kernel[k + radius]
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
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y) <= radius) mask[y * width + x] = 255
    }
  }
  return mask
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

function gaussianKernel(sigma: number, radius: number): Float32Array {
  const kernel = new Float32Array(radius * 2 + 1)
  for (let i = -radius; i <= radius; i++) kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma))
  return kernel
}
