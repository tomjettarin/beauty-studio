import { feather, rasterPolygon, ring } from "./mask"
import {
  CHIN,
  FACE_OVAL,
  FOREHEAD,
  LEFT_CHEEK,
  LEFT_EYE,
  LEFT_EYE_OUTER,
  LEFT_JAW,
  NOSE_LEFT,
  NOSE_RIGHT,
  OUTER_LIP,
  RIGHT_CHEEK,
  RIGHT_EYE,
  RIGHT_EYE_OUTER,
  RIGHT_JAW,
  distance,
  interocular,
  midpoint,
  mouthCenter,
  mouthHeight,
  type Point,
} from "./topology"
import { SHAPE_CAP, type FaceAdjust, type LiquifyStroke } from "./types"

export type FaceGeom = { points: Point[]; person: Uint8Array | null }

type Shape = FaceAdjust["shape"]

export type { LiquifyStroke }

export function liquifyDelta(x: number, y: number, strokes: LiquifyStroke[], cover: number): { dx: number; dy: number } {
  let dx = 0
  let dy = 0
  for (const stroke of strokes) {
    const pull = liquifyAt(x, y, [stroke])
    const gate = stroke.protect === false ? 1 : cover
    dx += pull.dx * gate
    dy += pull.dy * gate
  }
  return { dx, dy }
}

export function liquifyAt(x: number, y: number, strokes: LiquifyStroke[]): { dx: number; dy: number } {
  let dx = 0
  let dy = 0
  for (const stroke of strokes) {
    const distance = Math.hypot(x - stroke.x, y - stroke.y)
    if (distance >= stroke.radius || stroke.radius <= 0) continue
    const weight = (1 - distance / stroke.radius) ** 2 * (stroke.power ?? 1)
    if (stroke.mode === "push") {
      dx += stroke.dx * weight
      dy += stroke.dy * weight
    } else {
      const sign = stroke.mode === "shrink" ? 1 : -1
      dx += (stroke.x - x) * sign * weight * 0.55
      dy += (stroke.y - y) * sign * weight * 0.55
    }
  }
  return { dx, dy }
}

export function displacementAt(x: number, y: number, points: Point[], shape: Shape): { dx: number; dy: number } {
  let dx = 0
  let dy = 0
  const iod = Math.max(interocular(points), 1e-6)
  const add = (pull: { dx: number; dy: number }) => {
    dx += pull.dx
    dy += pull.dy
  }
  add(eyePull(x, y, points, LEFT_EYE, 468, LEFT_EYE_OUTER, 133, shape.eye))
  add(eyePull(x, y, points, RIGHT_EYE, 473, RIGHT_EYE_OUTER, 362, shape.eye))
  add(axisPull(x, y, points[LEFT_JAW], towardMidline(points, points[LEFT_JAW], iod * SHAPE_CAP.jaw), iod * 0.45, shape.jaw))
  add(axisPull(x, y, points[RIGHT_JAW], towardMidline(points, points[RIGHT_JAW], iod * SHAPE_CAP.jaw), iod * 0.45, shape.jaw))
  add(axisPull(x, y, points[LEFT_CHEEK], towardMidline(points, points[LEFT_CHEEK], iod * SHAPE_CAP.cheek), iod * 0.45, shape.cheek))
  add(axisPull(x, y, points[RIGHT_CHEEK], towardMidline(points, points[RIGHT_CHEEK], iod * SHAPE_CAP.cheek), iod * 0.45, shape.cheek))
  const up = unit(points[FOREHEAD], points[CHIN])
  add(axisPull(x, y, points[CHIN], { dx: up.dx * iod * SHAPE_CAP.chin, dy: up.dy * iod * SHAPE_CAP.chin }, iod * 0.35, shape.chin))
  add(axisPull(x, y, points[FOREHEAD], { dx: -up.dx * iod * SHAPE_CAP.forehead, dy: -up.dy * iod * SHAPE_CAP.forehead }, iod * 0.35, shape.forehead))
  const noseSpan = Math.max(distance(points[NOSE_LEFT], points[NOSE_RIGHT]), 1e-6)
  const noseMid = midpoint(points[NOSE_LEFT], points[NOSE_RIGHT])
  add(towardPoint(x, y, points[NOSE_LEFT], noseMid, noseSpan * SHAPE_CAP.nose, noseSpan, shape.nose))
  add(towardPoint(x, y, points[NOSE_RIGHT], noseMid, noseSpan * SHAPE_CAP.nose, noseSpan, shape.nose))
  const mouth = mouthCenter(points)
  const lipReach = Math.max(mouthHeight(points), 1e-6) * SHAPE_CAP.lip
  const lipRadius = Math.max(mouthHeight(points), 1e-6)
  if (mouthHeight(points) > 0) {
    for (const index of OUTER_LIP) {
      add(awayFromPoint(x, y, points[index], mouth, lipReach, lipRadius, shape.lip))
    }
  }
  return { dx, dy }
}

export function coverageWeight(width: number, height: number, points: Point[], person: Uint8Array | null): Uint8Array {
  if (person && person.length === width * height) return person
  return ovalWeight(width, height, points)
}

export function scaleLiquify(strokes: LiquifyStroke[], width: number, height: number): LiquifyStroke[] {
  const short = Math.min(width, height)
  return strokes.map((stroke) => ({
    ...stroke,
    x: stroke.x * width,
    y: stroke.y * height,
    radius: stroke.radius * short,
    dx: stroke.dx * short,
    dy: stroke.dy * short,
  }))
}

export function warpField(
  width: number,
  height: number,
  faces: { points: Point[]; shape: Shape; person: Uint8Array | null }[],
  stride: number,
  strokes: LiquifyStroke[] = [],
): { cols: number; rows: number; data: Float32Array } {
  const cols = Math.ceil(width / stride)
  const rows = Math.ceil(height / stride)
  const data = new Float32Array(cols * rows * 2)
  const weights = faces.map((face) => coverageWeight(width, height, face.points, face.person))
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * stride
      const y = row * stride
      let dx = 0
      let dy = 0
      faces.forEach((face, index) => {
        const pull = displacementAt(x, y, face.points, face.shape)
        const weight = maskAt(weights[index], width, height, x, y)
        dx += pull.dx * weight
        dy += pull.dy * weight
      })
      let cover = 0
      for (let index = 0; index < weights.length; index++) cover = Math.max(cover, maskAt(weights[index], width, height, x, y))
      const brush = liquifyDelta(x, y, strokes, cover)
      dx += brush.dx
      dy += brush.dy
      const offset = (row * cols + col) * 2
      data[offset] = dx
      data[offset + 1] = dy
    }
  }
  return { cols, rows, data }
}

function eyePull(
  x: number,
  y: number,
  points: Point[],
  ringIndices: readonly number[],
  iris: number,
  outer: number,
  inner: number,
  slider: number,
): { dx: number; dy: number } {
  const width = distance(points[outer], points[inner])
  if (width <= 0 || slider === 0) return { dx: 0, dy: 0 }
  const center = points[iris] ?? centroid(ring(points, ringIndices))
  const radius = 1.6 * width
  const d = Math.hypot(x - center.x, y - center.y)
  if (d === 0 || d >= radius) return { dx: 0, dy: 0 }
  const w = (1 - d / radius) ** 2
  const s = (slider / 50) * SHAPE_CAP.eye
  const factor = 1 / (1 + s * w) - 1
  return { dx: (x - center.x) * factor, dy: (y - center.y) * factor }
}

function axisPull(x: number, y: number, origin: Point, vector: { dx: number; dy: number }, radius: number, slider: number): { dx: number; dy: number } {
  if (slider === 0 || radius <= 0) return { dx: 0, dy: 0 }
  const d = Math.hypot(x - origin.x, y - origin.y)
  if (d >= radius) return { dx: 0, dy: 0 }
  const w = (1 - d / radius) ** 2
  const scale = (slider / 50) * w
  return { dx: vector.dx * scale, dy: vector.dy * scale }
}

function towardPoint(x: number, y: number, origin: Point, target: Point, reach: number, radius: number, slider: number) {
  return axisPull(x, y, origin, { dx: unit(target, origin).dx * reach, dy: unit(target, origin).dy * reach }, radius, slider)
}

function awayFromPoint(x: number, y: number, origin: Point, center: Point, reach: number, radius: number, slider: number) {
  const out = unit(origin, center)
  return axisPull(x, y, origin, { dx: out.dx * reach, dy: out.dy * reach }, radius, slider)
}

function towardMidline(points: Point[], origin: Point, reach: number): { dx: number; dy: number } {
  const x = midlineX(points, origin.y)
  const sign = x === origin.x ? 0 : Math.sign(x - origin.x)
  return { dx: sign * reach, dy: 0 }
}

function midlineX(points: Point[], y: number): number {
  const a = points[FOREHEAD]
  const b = points[CHIN]
  if (Math.abs(b.y - a.y) < 1e-6) return (a.x + b.x) / 2
  const t = (y - a.y) / (b.y - a.y)
  return a.x + (b.x - a.x) * t
}

function unit(to: Point, from: Point): { dx: number; dy: number } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length === 0) return { dx: 0, dy: 0 }
  return { dx: dx / length, dy: dy / length }
}

function centroid(polygon: Point[]): Point {
  const sum = polygon.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 })
  return { x: sum.x / polygon.length, y: sum.y / polygon.length }
}

function ovalWeight(width: number, height: number, points: Point[]): Uint8Array {
  const oval = rasterPolygon(width, height, ring(points, FACE_OVAL))
  return feather(oval, width, height, Math.max(1, interocular(points) * 0.08))
}

function maskAt(mask: Uint8Array, width: number, height: number, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= width || y >= height) return 0
  return mask[y * width + x] / 255
}
