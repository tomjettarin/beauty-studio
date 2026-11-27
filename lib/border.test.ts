import assert from "node:assert/strict"
import test from "node:test"
import { BORDERS, borderInset, paintBorder } from "./border"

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

test("a polaroid keeps the photo and adds the white band around it", () => {
  const rgba = new Uint8ClampedArray(32 * 32 * 4)
  for (let i = 0; i < 32 * 32; i++) {
    rgba[i * 4] = 40
    rgba[i * 4 + 1] = 50
    rgba[i * 4 + 2] = 60
    rgba[i * 4 + 3] = 255
  }
  const image = { width: 32, height: 32, rgba }
  const out = paintBorder(image, "polaroid")
  const pad = borderInset(32, 32, "polaroid")
  assert.equal(out.width, 32)
  assert.equal(out.height, 32)
  assert.ok(pad.bottom > pad.top)
  const cx = pad.left + Math.floor((32 - pad.left - pad.right) / 2)
  const cy = pad.top + Math.floor((32 - pad.top - pad.bottom) / 2)
  const mid = (cy * 32 + cx) * 4
  assert.ok(Math.abs(out.rgba[mid] - 40) < 8)
  const bottom = ((31 * 32) + 16) * 4
  assert.equal(out.rgba[bottom], 255)
  assert.equal(out.rgba[bottom + 1], 255)
  assert.equal(out.rgba[bottom + 2], 255)
})
