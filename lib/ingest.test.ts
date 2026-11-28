import assert from "node:assert/strict"
import test from "node:test"
import { acceptMime, fitLongEdge, orientationSwapsAxes, readExifOrientation } from "./ingest"

test("heic is accepted and a tiff is refused", () => {
  assert.deepEqual(acceptMime("image/heic"), { ok: true })
  assert.deepEqual(acceptMime("image/heif"), { ok: true })
  assert.deepEqual(acceptMime("image/jpeg"), { ok: true })
  assert.deepEqual(acceptMime("image/tiff"), { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" })
})

test("orientations 5 through 8 swap axes", () => {
  assert.equal(orientationSwapsAxes(6), true)
  assert.equal(orientationSwapsAxes(1), false)
})

test("orientation is read from the JPEG EXIF bytes", () => {
  assert.equal(readExifOrientation(jpegWithOrientation(6)), 6)
  assert.equal(readExifOrientation(jpegWithOrientation(1)), 1)
  assert.equal(readExifOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 1)
  assert.equal(readExifOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), 1)
})

function jpegWithOrientation(orientation: number): Uint8Array {
  const exif = [
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ]
  const length = exif.length + 2
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, length >> 8, length & 0xff, ...exif, 0xff, 0xd9])
}

test("a 5000 pixel edge is fitted to 4096 and announced", () => {
  const fit = fitLongEdge(5000, 2500, 4096)
  assert.equal(fit.width, 4096)
  assert.equal(fit.notice, "ย่อเพื่อแต่งเหลือด้านยาว 4096")
})
