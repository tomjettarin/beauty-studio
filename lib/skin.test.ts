import assert from "node:assert/strict"
import test from "node:test"
import { applyBands, evenChroma } from "./skin"

test("smooth 0 and texture 100 keep the source inside the skin mask", () => {
  const src = { r: 0.2, g: 0.4, b: 0.6 }
  const low = { r: 0.1, g: 0.1, b: 0.1 }
  const mid = { r: 0.05, g: 0.1, b: 0.2 }
  const high = { r: 0.05, g: 0.2, b: 0.3 }
  assert.deepEqual(applyBands(src, low, mid, high, 0, 100, 255), src)
})

test("smooth 100 keeps 15 percent of the mid band", () => {
  const src = { r: 1, g: 0, b: 0 }
  const low = { r: 0, g: 0, b: 0 }
  const mid = { r: 1, g: 0, b: 0 }
  const high = { r: 0, g: 0, b: 0 }
  const out = applyBands(src, low, mid, high, 100, 100, 255)
  assert.ok(Math.abs(out.r - 0.15) < 1e-6)
})

test("texture 0 clears the high band only inside the skin mask", () => {
  const src = { r: 0.4, g: 0.4, b: 0.4 }
  const low = { r: 0.2, g: 0.2, b: 0.2 }
  const mid = { r: 0, g: 0, b: 0 }
  const high = { r: 0.2, g: 0.2, b: 0.2 }
  const inside = applyBands(src, low, mid, high, 0, 0, 255)
  const outside = applyBands(src, low, mid, high, 0, 0, 0)
  assert.ok(Math.abs(inside.r - 0.2) < 1e-6)
  assert.deepEqual(outside, src)
})

test("even 100 keeps luma and takes the low band chroma", () => {
  const pixel = { r: 0.8, g: 0.2, b: 0.2 }
  const low = { r: 0.2, g: 0.4, b: 0.6 }
  const out = evenChroma(pixel, low, 100, 255)
  const luma = (p: { r: number; g: number; b: number }) => 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b
  assert.ok(Math.abs(luma(out) - luma(pixel)) < 1e-6)
  assert.ok(Math.abs(out.r - out.g) > 0.05)
})
