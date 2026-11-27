import assert from "node:assert/strict"
import test from "node:test"
import { EXPORT_STRIDE, PREVIEW_STRIDE, exportPixelSize, previewPixelSize } from "./export"

test("export keeps a 4000 pixel framed edge instead of the preview edge", () => {
  const size = exportPixelSize(4000, 3000, { turns: 0, flipX: false, crop: null })
  assert.deepEqual(size, { width: 4000, height: 3000 })
  const preview = previewPixelSize(size.width, size.height)
  assert.equal(Math.max(preview.width, preview.height), 1280)
})

test("strides stay 2 for preview and 1 for export", () => {
  assert.equal(PREVIEW_STRIDE, 2)
  assert.equal(EXPORT_STRIDE, 1)
})
