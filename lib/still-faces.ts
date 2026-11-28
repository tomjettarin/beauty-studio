import { dedupeBoxes, expandBox, faceTiles, iou, mapNormalized, type Box } from "./face-locate"
import type { RawFace } from "./detect"
import { NOSE_TIP, type Point } from "./topology"
import { STUDIO_LIMITS } from "./types"

const CROP_SHORT_SIDE = 256
const CROP_LONG_SIDE = 768

export type StillLandmarker = {
  detect: (image: HTMLCanvasElement) => {
    faceLandmarks: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>
  }
}

export type StillFinder = {
  detect: (image: HTMLCanvasElement) => {
    detections: ReadonlyArray<{
      boundingBox?: { originX: number; originY: number; width: number; height: number } | null
      categories: ReadonlyArray<{ score: number }>
    }>
  }
}

type Located = RawFace & { box: Box }

export function stillFaces(source: HTMLCanvasElement, landmarker: StillLandmarker, finder: StillFinder): RawFace[] {
  const width = source.width
  const height = source.height
  const found: Located[] = landmarksOn(landmarker, source, { x: 0, y: 0, width, height })
  const tile = document.createElement("canvas")
  const hits: Array<{ box: Box; score: number }> = []
  for (const region of faceTiles(width, height)) {
    tile.width = region.width
    tile.height = region.height
    const ctx = tile.getContext("2d")
    if (!ctx) continue
    ctx.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, region.width, region.height)
    let detections: ReturnType<StillFinder["detect"]>["detections"] = []
    try {
      detections = finder.detect(tile).detections
    } catch {
      continue
    }
    for (const det of detections) {
      const box = det.boundingBox
      if (!box || box.width < 8 || box.height < 8) continue
      hits.push({
        box: { x: region.x + box.originX, y: region.y + box.originY, width: box.width, height: box.height },
        score: det.categories[0]?.score ?? 0,
      })
    }
  }
  const crop = document.createElement("canvas")
  for (const hit of dedupeBoxes(hits)) {
    if (found.some((face) => iou(face.box, hit.box) >= 0.3)) continue
    const expanded = expandBox(hit.box, width, height, 0.6)
    const drawn = drawUpscaled(crop, source, expanded)
    if (!drawn) continue
    for (const face of landmarksOn(landmarker, crop, expanded)) {
      const nose = face.points[NOSE_TIP]
      if (!nose) continue
      if (found.some((other) => near(other.points[NOSE_TIP], nose, Math.min(other.box.height, face.box.height)))) continue
      found.push(face)
    }
  }
  found.sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)
  return found.slice(0, STUDIO_LIMITS.maxFaces).map(({ score, points }) => ({ score, points }))
}

function drawUpscaled(crop: HTMLCanvasElement, source: HTMLCanvasElement, expanded: Box): boolean {
  let scale = Math.max(1, CROP_SHORT_SIDE / Math.min(expanded.width, expanded.height))
  const long = Math.max(expanded.width, expanded.height) * scale
  if (long > CROP_LONG_SIDE) scale *= CROP_LONG_SIDE / long
  crop.width = Math.max(1, Math.round(expanded.width * scale))
  crop.height = Math.max(1, Math.round(expanded.height * scale))
  const ctx = crop.getContext("2d")
  if (!ctx) return false
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(source, expanded.x, expanded.y, expanded.width, expanded.height, 0, 0, crop.width, crop.height)
  return true
}

function landmarksOn(landmarker: StillLandmarker, image: HTMLCanvasElement, crop: Box): Located[] {
  let marks: ReturnType<StillLandmarker["detect"]>["faceLandmarks"] = []
  try {
    marks = landmarker.detect(image).faceLandmarks
  } catch {
    return []
  }
  const faces: Located[] = []
  for (const face of marks) {
    if (face.length < 468) continue
    const points: Point[] = Array.from({ length: 478 }, (_, index) => mapNormalized(face[index]?.x ?? 0, face[index]?.y ?? 0, crop))
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const point of points) {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    }
    faces.push({
      score: 1,
      points,
      box: { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) },
    })
  }
  return faces
}

function near(a: Point | undefined, b: Point, faceSize: number): boolean {
  if (!a) return false
  return Math.hypot(a.x - b.x, a.y - b.y) < Math.max(8, faceSize * 0.5)
}
