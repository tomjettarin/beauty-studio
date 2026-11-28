import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { adjustableFaces, listedFaces, loadCheckedAsset } from "./detect"
import { FACE_DETECTOR_BYTES, FACE_DETECTOR_URL, FACE_LANDMARKER_BYTES, FACE_LANDMARKER_URL, HAIR_SEGMENTER_BYTES, HAIR_SEGMENTER_URL, SELFIE_SEGMENTER_BYTES, SELFIE_SEGMENTER_URL, SKIN_SEGMENTER_BYTES, SKIN_SEGMENTER_URL } from "./models"

test("a low score face is listed but not adjustable", () => {
  const raw = [
    { score: 0.9, points: [] },
    { score: 0.4, points: [] },
  ]
  assert.equal(listedFaces(raw).length, 2)
  assert.equal(adjustableFaces(raw).length, 1)
  assert.equal(adjustableFaces(raw)[0].score, 0.9)
})

test("vendored models and wasm match the recorded sizes and stay on this origin", () => {
  assert.equal(FACE_LANDMARKER_URL, "/models/face_landmarker.task")
  assert.equal(SELFIE_SEGMENTER_URL, "/models/selfie_segmenter.tflite")
  assert.equal(HAIR_SEGMENTER_URL, "/models/hair_segmenter.tflite")
  assert.equal(FACE_DETECTOR_URL, "/models/blaze_face_full_range.tflite")
  assert.equal(SKIN_SEGMENTER_URL, "/models/selfie_multiclass.tflite")
  assert.equal(readFileSync(new URL("../public/models/face_landmarker.task", import.meta.url)).length, FACE_LANDMARKER_BYTES)
  assert.equal(readFileSync(new URL("../public/models/selfie_segmenter.tflite", import.meta.url)).length, SELFIE_SEGMENTER_BYTES)
  assert.equal(readFileSync(new URL("../public/models/hair_segmenter.tflite", import.meta.url)).length, HAIR_SEGMENTER_BYTES)
  assert.equal(readFileSync(new URL("../public/models/blaze_face_full_range.tflite", import.meta.url)).length, FACE_DETECTOR_BYTES)
  assert.equal(readFileSync(new URL("../public/models/selfie_multiclass.tflite", import.meta.url)).length, SKIN_SEGMENTER_BYTES)
  assert.ok(readFileSync(new URL("../public/mediapipe/vision_wasm_internal.wasm", import.meta.url)).length > 0)
  const source = readFileSync(new URL("./detect.ts", import.meta.url), "utf8")
  assert.match(source, /loadCheckedAsset/)
  assert.equal(source.includes("storage.googleapis.com"), false)
  assert.equal(source.includes("cdn.jsdelivr.net"), false)
})

test("a model with the wrong size is fetched once more and then rejected", async () => {
  let calls = 0
  await assert.rejects(
    () =>
      loadCheckedAsset(FACE_LANDMARKER_BYTES, async () => {
        calls += 1
        return new Uint8Array(4)
      }),
    /โหลดตัวจับหน้าไม่สำเร็จ/,
  )
  assert.equal(calls, 2)
  calls = 0
  const bytes = await loadCheckedAsset(3, async () => {
    calls += 1
    return new Uint8Array(calls === 1 ? 1 : 3)
  })
  assert.equal(bytes.length, 3)
  assert.equal(calls, 2)
})
