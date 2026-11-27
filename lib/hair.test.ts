import assert from "node:assert/strict"
import test from "node:test"
import { hairMaskFromResult, recolorHair } from "./hair"

test("hair color moves a hair pixel and leaves the face pixel", () => {
  const rgba = new Uint8ClampedArray([40, 30, 20, 255, 180, 140, 120, 255])
  const image = { width: 2, height: 1, rgba }
  assert.equal(recolorHair(image, new Uint8Array([255, 0]), "#2244aa", 0), image)
  const out = recolorHair(image, new Uint8Array([255, 0]), "#2244aa", 100)
  assert.ok(out.rgba[2] > out.rgba[0])
  assert.equal(out.rgba[4], 180)
  assert.equal(out.rgba[5], 140)
  assert.equal(out.rgba[6], 120)
})

test("a hair confidence mask is copied and closed", () => {
  let closed = 0
  const mask = hairMaskFromResult(2, 1, {
    confidenceMasks: [
      { getAsFloat32Array: () => new Float32Array([0.1, 0.2]), close: () => { closed += 1 } },
      { getAsFloat32Array: () => new Float32Array([0, 0.5]), close: () => { closed += 1 } },
    ],
    categoryMask: { getAsUint8Array: () => new Uint8Array([0, 1]), close: () => { closed += 1 } },
  })
  assert.deepEqual(mask, new Uint8Array([0, 128]))
  assert.equal(closed, 3)
})
