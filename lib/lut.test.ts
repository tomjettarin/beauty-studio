import assert from "node:assert/strict"
import test from "node:test"
import { LUTS, applyLut, parseCube } from "./lut"

test("an identity cube keeps a red pixel and a broken cube is refused", () => {
  const lut = parseCube(LUTS[0].cube)
  assert.ok(lut)
  const rgba = new Uint8ClampedArray([255, 0, 0, 255])
  const out = applyLut({ width: 1, height: 1, rgba }, lut)
  assert.ok(out.rgba[0] > 250)
  assert.equal(out.rgba[1], 0)
  assert.equal(parseCube("not a cube"), null)
})

test("there are at least ten built-in cubes and the warm one lifts red", () => {
  assert.ok(LUTS.length >= 10)
  const warm = parseCube(LUTS.find((item) => item.id === "warm")?.cube ?? "")
  assert.ok(warm)
  const rgba = new Uint8ClampedArray([200, 100, 100, 255])
  const out = applyLut({ width: 1, height: 1, rgba }, warm)
  assert.ok(out.rgba[0] > rgba[0])
})
