import assert from "node:assert/strict"
import test from "node:test"
import { adjustableFaces, listedFaces } from "./detect"
import { FACE_LANDMARKER_BYTES, SELFIE_SEGMENTER_BYTES } from "./models"

test("a low score face is listed but not adjustable", () => {
  const raw = [
    { score: 0.9, points: [] },
    { score: 0.4, points: [] },
  ]
  assert.equal(listedFaces(raw).length, 2)
  assert.equal(adjustableFaces(raw).length, 1)
  assert.equal(adjustableFaces(raw)[0].score, 0.9)
})

test("recorded model sizes are positive integers", () => {
  assert.equal(Number.isInteger(FACE_LANDMARKER_BYTES), true)
  assert.equal(Number.isInteger(SELFIE_SEGMENTER_BYTES), true)
  assert.ok(FACE_LANDMARKER_BYTES > 0)
  assert.ok(SELFIE_SEGMENTER_BYTES > 0)
})
