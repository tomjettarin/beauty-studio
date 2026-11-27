import assert from "node:assert/strict"
import test from "node:test"
import { acceptMime, fitLongEdge, orientationSwapsAxes } from "./ingest"

test("heic is refused and jpeg is accepted", () => {
  assert.deepEqual(acceptMime("image/heic"), { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" })
  assert.deepEqual(acceptMime("image/jpeg"), { ok: true })
})

test("orientations 5 through 8 swap axes", () => {
  assert.equal(orientationSwapsAxes(6), true)
  assert.equal(orientationSwapsAxes(1), false)
})

test("a 5000 pixel edge is fitted to 4096 and announced", () => {
  const fit = fitLongEdge(5000, 2500, 4096)
  assert.equal(fit.width, 4096)
  assert.equal(fit.notice, "ย่อเพื่อแต่งเหลือด้านยาว 4096")
})
