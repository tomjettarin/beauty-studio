import assert from "node:assert/strict"
import test from "node:test"
import { gradePixel } from "./grade"

test("zero grade returns the pixel", () => {
  const pixel = { r: 0.2, g: 0.4, b: 0.6 }
  assert.deepEqual(gradePixel(pixel, { exposure: 0, contrast: 0, warmth: 0, saturation: 0 }), pixel)
})

test("exposure 50 multiplies linear color by 2^0.5", () => {
  const out = gradePixel({ r: 0.25, g: 0.25, b: 0.25 }, { exposure: 50, contrast: 0, warmth: 0, saturation: 0 })
  assert.ok(Math.abs(out.r - 0.25 * Math.sqrt(2)) < 1e-6)
})

test("warmth 50 lifts red by 6 percent and drops blue by 6 percent", () => {
  const out = gradePixel({ r: 0.5, g: 0.5, b: 0.5 }, { exposure: 0, contrast: 0, warmth: 50, saturation: 0 })
  assert.ok(Math.abs(out.r - 0.53) < 1e-6)
  assert.ok(Math.abs(out.b - 0.47) < 1e-6)
})
