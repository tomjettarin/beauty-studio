import assert from "node:assert/strict"
import test from "node:test"
import { cutoutPerson } from "./overlay"
import { decontaminate, refineMatte } from "./matte"

test("a cutout edge drops a background fringe and fades across more than one pixel", () => {
  const width = 24
  const height = 12
  const rgba = new Uint8ClampedArray(width * height * 4)
  const person = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      const background = x < 10
      rgba[at] = background ? 210 : 186
      rgba[at + 1] = background ? 40 : 140
      rgba[at + 2] = background ? 50 : 118
      rgba[at + 3] = 255
      person[y * width + x] = background ? 0 : 255
    }
  }
  for (let y = 0; y < height; y++) {
    const at = (y * width + 10) * 4
    rgba[at] = 210
    rgba[at + 1] = 40
    rgba[at + 2] = 50
  }
  const image = { width, height, rgba }
  const alpha = refineMatte(image, person)
  const clean = decontaminate(image, alpha)
  const cut = cutoutPerson(clean, alpha)
  assert.ok(alpha[6] < 16)
  assert.ok(alpha[11 * width + 20] > 220)
  assert.ok(alpha[4 * width + 10] < 48)
  let mid = 0
  let cliff = 0
  for (let y = 2; y < height - 2; y++) {
    for (let x = 1; x < width; x++) {
      const value = alpha[y * width + x]
      if (value > 16 && value < 240) mid += 1
      cliff = Math.max(cliff, Math.abs(value - alpha[y * width + x - 1]))
    }
  }
  assert.ok(mid > 8)
  assert.ok(cliff < 200)
  for (let i = 0; i < alpha.length; i++) {
    if (cut.rgba[i * 4 + 3] < 100) continue
    assert.ok(cut.rgba[i * 4] - cut.rgba[i * 4 + 1] < 55)
  }
  const skin = (6 * width + 20) * 4
  assert.ok(Math.abs(cut.rgba[skin] - 186) < 12)
  assert.equal(cut.rgba[skin + 3], alpha[6 * width + 20])
})
