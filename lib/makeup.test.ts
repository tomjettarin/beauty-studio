import assert from "node:assert/strict"
import test from "node:test"
import { applyMakeupPixel } from "./makeup"
import { identityFaceAdjust } from "./types"

const clear = { lip: 0, blush: 0, shadow: 0, teeth: 0, eye: 0, brow: 0, liner: 0 }

test("teeth whitening does nothing outside the inner lip", () => {
  const src = { r: 0.2, g: 0.1, b: 0.1 }
  const makeup = identityFaceAdjust().makeup
  makeup.teeth = 100
  assert.deepEqual(applyMakeupPixel(src, makeup, clear, src), src)
})

test("full lipstick is 70 percent of the lip hex mixed toward the source", () => {
  const src = { r: 1, g: 1, b: 1 }
  const makeup = identityFaceAdjust().makeup
  makeup.lip.amount = 100
  makeup.lip.hex = "#000000"
  const masks = { ...clear, lip: 255 }
  const out = applyMakeupPixel(src, makeup, masks, src)
  assert.ok(Math.abs(out.r - 0.3) < 1e-6)
})

test("brow 100 multiplies the high band by 1.4 inside the brow mask", () => {
  const src = { r: 0.5, g: 0.5, b: 0.5 }
  const high = { r: 0.2, g: 0, b: 0 }
  const makeup = identityFaceAdjust().makeup
  makeup.brow = 100
  const out = applyMakeupPixel(src, makeup, { ...clear, brow: 255 }, high)
  assert.ok(Math.abs(out.r - (0.5 - 0.2 + 0.2 * 1.4)) < 1e-6)
})
