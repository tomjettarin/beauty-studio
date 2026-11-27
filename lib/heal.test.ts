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

test("a wide spot on a color boundary keeps each side", () => {
  const width = 21
  const height = 11
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      const left = x < 10
      rgba[at] = left ? 20 : 220
      rgba[at + 1] = left ? 40 : 180
      rgba[at + 2] = left ? 200 : 30
      rgba[at + 3] = 255
    }
  }
  const image = { width, height, rgba }
  const out = healImage(image, [{ x: 10 / width, y: 5 / height, radius: 4 / height }])
  const left = (5 * width + 9) * 4
  const right = (5 * width + 11) * 4
  assert.ok(out.rgba[left + 2] > 160)
  assert.ok(out.rgba[right] > 160)
})

test("a large blemish is rebuilt from the surrounding gradient", () => {
  const width = 15
  const height = 31
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      const tone = y * 8
      rgba[at] = tone
      rgba[at + 1] = tone
      rgba[at + 2] = tone
      rgba[at + 3] = 255
    }
  }
  const cx = 7
  const cy = 15
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > 16) continue
      const at = (y * width + x) * 4
      rgba[at] = 255
      rgba[at + 1] = 0
      rgba[at + 2] = 0
    }
  }
  const image = { width, height, rgba }
  const out = healImage(image, [{ x: cx / width, y: cy / height, radius: 5 / width }])
  const above = (12 * width + cx) * 4
  const below = (18 * width + cx) * 4
  assert.ok(Math.abs(out.rgba[above] - 96) < 28)
  assert.ok(Math.abs(out.rgba[below] - 144) < 28)
  assert.ok(out.rgba[below] > out.rgba[above] + 30)
})
