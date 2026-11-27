import assert from "node:assert/strict"
import test from "node:test"
import { collage, idSheet } from "./sheet"

test("a two-photo collage keeps the first photo on the left", () => {
  const left = solid(8, 8, 10)
  const right = solid(8, 8, 200)
  const out = collage([left, right], "2")
  assert.equal(out.rgba[0], 10)
  assert.equal(out.rgba[(out.width - 1) * 4], 200)
})

test("an ID sheet repeats the photo on a 2 by 2 page", () => {
  const photo = solid(4, 6, 40)
  const out = idSheet(photo, 2, 2)
  assert.equal(out.width, 8)
  assert.equal(out.height, 12)
  assert.equal(out.rgba[0], 40)
  assert.equal(out.rgba[((6 * 8 + 4) * 4)], 40)
})

function solid(width: number, height: number, value: number) {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = value
    rgba[i * 4 + 1] = value
    rgba[i * 4 + 2] = value
    rgba[i * 4 + 3] = 255
  }
  return { width, height, rgba }
}
