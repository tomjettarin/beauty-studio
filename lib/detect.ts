import {
  FACE_DETECTOR_BYTES,
  FACE_DETECTOR_URL,
  FACE_LANDMARKER_BYTES,
  FACE_LANDMARKER_URL,
  HAIR_SEGMENTER_BYTES,
  HAIR_SEGMENTER_URL,
  SELFIE_SEGMENTER_BYTES,
  SELFIE_SEGMENTER_URL,
  SKIN_SEGMENTER_BYTES,
  SKIN_SEGMENTER_URL,
  VISION_WASM_URL,
} from "./models"
import { modelDecision } from "./runtime"
import { STUDIO_LIMITS } from "./types"
import type { Point } from "./topology"

export type RawFace = { score: number; points: Point[] }

export function listedFaces(raw: RawFace[]): RawFace[] {
  return raw.filter((face) => face.score > 0).slice(0, STUDIO_LIMITS.maxFaces)
}

export function adjustableFaces(raw: RawFace[]): RawFace[] {
  return listedFaces(raw).filter((face) => face.score >= 0.5)
}

export async function loadCheckedAsset(
  expected: number,
  pull: () => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Uint8Array<ArrayBuffer>> {
  let retried = false
  for (;;) {
    let bytes = new Uint8Array(0)
    try {
      bytes = await pull()
    } catch {
      bytes = new Uint8Array(0)
    }
    const decision = modelDecision(bytes.byteLength, expected, retried)
    if (decision === "ok") return bytes
    if (decision === "fail") throw new Error("โหลดตัวจับหน้าไม่สำเร็จ")
    retried = true
  }
}

async function fetchBytes(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url)
  if (!response.ok) throw new Error("โหลดตัวจับหน้าไม่สำเร็จ")
  const source = new Uint8Array(await response.arrayBuffer())
  const copy = new Uint8Array(source.byteLength)
  copy.set(source)
  return copy
}

export async function createDetector(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(VISION_WASM_URL)
  const modelAssetBuffer = await loadCheckedAsset(FACE_LANDMARKER_BYTES, () => fetchBytes(FACE_LANDMARKER_URL))
  return vision.FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: mode,
    numFaces: STUDIO_LIMITS.maxFaces,
    outputFacialTransformationMatrixes: true,
    minFaceDetectionConfidence: mode === "IMAGE" ? 0.3 : 0.5,
    minFacePresenceConfidence: mode === "IMAGE" ? 0.3 : 0.5,
  })
}

export async function createBoxDetector(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(VISION_WASM_URL)
  const modelAssetBuffer = await loadCheckedAsset(FACE_DETECTOR_BYTES, () => fetchBytes(FACE_DETECTOR_URL))
  return vision.FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: mode,
    minDetectionConfidence: 0.3,
    minSuppressionThreshold: 0.3,
  })
}

export async function createSegmenter(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(VISION_WASM_URL)
  const modelAssetBuffer = await loadCheckedAsset(SELFIE_SEGMENTER_BYTES, () => fetchBytes(SELFIE_SEGMENTER_URL))
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: mode,
    outputCategoryMask: true,
  })
}

export async function createHairSegmenter(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(VISION_WASM_URL)
  const modelAssetBuffer = await loadCheckedAsset(HAIR_SEGMENTER_BYTES, () => fetchBytes(HAIR_SEGMENTER_URL))
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: mode,
    outputCategoryMask: true,
    outputConfidenceMasks: true,
  })
}

export async function createSkinSegmenter(mode: "IMAGE" | "VIDEO" = "IMAGE") {
  const vision = await import("@mediapipe/tasks-vision")
  const files = await vision.FilesetResolver.forVisionTasks(VISION_WASM_URL)
  const modelAssetBuffer = await loadCheckedAsset(SKIN_SEGMENTER_BYTES, () => fetchBytes(SKIN_SEGMENTER_URL))
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: mode,
    outputCategoryMask: true,
  })
}
