import assert from "node:assert/strict"
import test from "node:test"
import { healImage } from "./heal"

test("a spot copies the surrounding color into the blemish", () => {
  const rgba = new Uint8ClampedArray(7 * 7 * 4)
  for (let i = 0; i < 7 * 7; i++) {
    rgba[i * 4] = 120
    rgba[i * 4 + 1] = 120
    rgba[i * 4 + 2] = 120
    rgba[i * 4 + 3] = 255
  }
  const center = (3 * 7 + 3) * 4
  rgba[center] = 255
  rgba[center + 1] = 0
  rgba[center + 2] = 0
  const image = { width: 7, height: 7, rgba }
  const out = healImage(image, [{ x: 3.5 / 7, y: 3.5 / 7, radius: 1 / 7 }])
  assert.ok(out.rgba[center] < 180)
  assert.ok(Math.abs(out.rgba[center] - out.rgba[center + 1]) < 40)
  assert.equal(healImage(image, []), image)
})
