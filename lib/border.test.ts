import assert from "node:assert/strict"
import test from "node:test"
import { BORDERS, paintBorder } from "./border"

test("a border paints the edge and leaves the center, and there are at least ten", () => {
  assert.ok(BORDERS.length >= 10)
  const rgba = new Uint8ClampedArray(20 * 20 * 4)
  for (let i = 0; i < 20 * 20; i++) {
    rgba[i * 4] = 10
    rgba[i * 4 + 1] = 20
    rgba[i * 4 + 2] = 30
    rgba[i * 4 + 3] = 255
  }
  const image = { width: 20, height: 20, rgba }
  const out = paintBorder(image, "rose")
  assert.equal(out.rgba[0], 156)
  assert.equal(out.rgba[(10 * 20 + 10) * 4], 10)
  assert.equal(paintBorder(image, null), image)
})
