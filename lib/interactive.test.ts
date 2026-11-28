import assert from "node:assert/strict"
import test from "node:test"
import { blurRadius, interactivePixelSize, scaleShape, shapeGain, warpStride } from "./interactive"
import { identityFaceAdjust } from "./types"

test("interactive size follows the screen and stays under 1600", () => {
  assert.deepEqual(interactivePixelSize(800, 600, 900), { width: 800, height: 600 })
  assert.deepEqual(interactivePixelSize(4000, 3000, 1800), { width: 1600, height: 1200 })
  assert.deepEqual(interactivePixelSize(4000, 3000, 1000), { width: 1000, height: 750 })
})

test("a small face gets a stronger shape and a large face stays at 1", () => {
  assert.equal(shapeGain(120, 800), 1)
  const gain = shapeGain(8, 960)
  assert.ok(gain > 2)
  assert.ok(gain <= 2.5)
  const scaled = scaleShape({ ...identityFaceAdjust().shape, jaw: 40 }, gain)
  assert.ok(scaled.jaw > 80)
  assert.equal(blurRadius(8), 4)
  assert.equal(warpStride(48, 48), 1)
  assert.ok(warpStride(4096, 3000) > 1)
})
