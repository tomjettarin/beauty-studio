import { FACE_LANDMARKER_URL, SELFIE_SEGMENTER_URL } from "./models"
import { STUDIO_LIMITS } from "./types"
import type { Point } from "./topology"

export type RawFace = { score: number; points: Point[] }

export function listedFaces(raw: RawFace[]): RawFace[] {
  return raw.filter((face) => face.score > 0).slice(0, STUDIO_LIMITS.maxFaces)
}

export function adjustableFaces(raw: RawFace[]): RawFace[] {
  return listedFaces(raw).filter((face) => face.score >= 0.5)
}

export async function createDetector(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm",
  )
  return vision.FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: FACE_LANDMARKER_URL },
    runningMode: mode,
    numFaces: STUDIO_LIMITS.maxFaces,
    outputFacialTransformationMatrixes: true,
  })
}

export async function createSegmenter() {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm",
  )
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: SELFIE_SEGMENTER_URL },
    runningMode: "IMAGE",
    outputCategoryMask: true,
  })
}
