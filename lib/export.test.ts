import assert from "node:assert/strict"
import test from "node:test"
import { EXPORT_STRIDE, JPEG_QUALITY, PREVIEW_STRIDE, encodeImage, exportPixelSize, previewPixelSize } from "./export"

test("export keeps a 4000 pixel framed edge instead of the preview edge", () => {
  const size = exportPixelSize(4000, 3000, { turns: 0, flipX: false, crop: null })
  assert.deepEqual(size, { width: 4000, height: 3000 })
  const preview = previewPixelSize(size.width, size.height)
  assert.equal(Math.max(preview.width, preview.height), 1280)
})

test("png and jpeg encode the framed size rather than the preview size", async () => {
  const framed = exportPixelSize(1600, 900, { turns: 0, flipX: false, crop: null })
  const preview = previewPixelSize(framed.width, framed.height)
  assert.equal(Math.max(preview.width, preview.height), 1280)
  const rgba = new Uint8ClampedArray(framed.width * framed.height * 4)
  rgba[0] = 12
  rgba[1] = 34
  rgba[2] = 56
  rgba[3] = 255
  const png = await encodeImage({ width: framed.width, height: framed.height, rgba }, "image/png")
  assert.equal(png[0], 0x89)
  assert.equal((png[16] << 24) | (png[17] << 16) | (png[18] << 8) | png[19], framed.width)
  assert.equal((png[20] << 24) | (png[21] << 16) | (png[22] << 8) | png[23], framed.height)
  const jpeg = await encodeImage({ width: framed.width, height: framed.height, rgba }, "image/jpeg")
  const sof = jpegFrameSize(jpeg)
  assert.deepEqual(sof, framed)
  assert.equal(JPEG_QUALITY, 0.92)
})

function jpegFrameSize(bytes: Uint8Array): { width: number; height: number } {
  for (let i = 0; i + 9 < bytes.length; i++) {
    if (bytes[i] !== 0xff) continue
    const marker = bytes[i + 1]
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: (bytes[i + 5] << 8) | bytes[i + 6],
        width: (bytes[i + 7] << 8) | bytes[i + 8],
      }
    }
  }
  return { width: 0, height: 0 }
}

test("strides stay 2 for preview and 1 for export", () => {
  assert.equal(PREVIEW_STRIDE, 2)
  assert.equal(EXPORT_STRIDE, 1)
})
