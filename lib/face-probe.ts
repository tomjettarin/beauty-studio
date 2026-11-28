import { createBoxDetector, createDetector } from "./detect"
import { stillFaces } from "./still-faces"

export async function probe(canvas: HTMLCanvasElement): Promise<Array<{ score: number; points: number[][] }>> {
  const landmarker = await createDetector("IMAGE")
  const finder = await createBoxDetector("IMAGE")
  return stillFaces(canvas, landmarker, finder).map((face) => ({
    score: face.score,
    points: face.points.map((point) => [Math.round(point.x * 10) / 10, Math.round(point.y * 10) / 10]),
  }))
}
