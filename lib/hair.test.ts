import assert from "node:assert/strict"
import test from "node:test"
import { HAIR_PRESETS, hairMaskFromResult, recolorHair } from "./hair"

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

test("hair recolor keeps the highlight brighter than the shadow", () => {
  const rgba = new Uint8ClampedArray([
    220, 200, 180, 255,
    40, 30, 20, 255,
    180, 140, 120, 255,
  ])
  const out = recolorHair({ width: 3, height: 1, rgba }, new Uint8Array([255, 255, 0]), "#8d8680", 100)
  const light = out.rgba[0] * 0.299 + out.rgba[1] * 0.587 + out.rgba[2] * 0.114
  const dark = out.rgba[4] * 0.299 + out.rgba[5] * 0.587 + out.rgba[6] * 0.114
  assert.ok(light > dark + 40)
  assert.equal(out.rgba[8], 180)
  assert.ok(HAIR_PRESETS.some((item) => item.id === "brown"))
  const ash = HAIR_PRESETS.find((item) => item.id === "ash")
  assert.ok(ash)
  assert.ok(Number.parseInt(ash.hex.slice(5, 7), 16) > Number.parseInt(ash.hex.slice(1, 3), 16))
  assert.ok(HAIR_PRESETS.length >= 5)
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
