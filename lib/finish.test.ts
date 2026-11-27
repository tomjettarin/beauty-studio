import assert from "node:assert/strict"
import test from "node:test"
import { applyBands, applyCurve, applyFinish, cropKeepingFace, hueShift, idCrop, identityCurve } from "./finish"
import { identityFinish } from "./finish"

test("a zero finish leaves every pixel in place", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255])
  const image = { width: 2, height: 1, rgba }
  assert.equal(applyFinish(image, identityFinish()), image)
})

test("hue 50 moves pure red toward blue and lifts green to the luma", () => {
  assert.deepEqual(hueShift({ r: 1, g: 0, b: 0 }, 0), { r: 1, g: 0, b: 0 })
  const shifted = hueShift({ r: 1, g: 0, b: 0 }, 50)
  assert.ok(Math.abs(shifted.g - 0.2126) < 0.001)
  assert.ok(Math.abs(shifted.b - 0.4222) < 0.001)
  assert.equal(shifted.r, 1)
})

test("vignette keeps the center and darkens a corner", () => {
  const rgba = new Uint8ClampedArray(3 * 3 * 4)
  rgba.fill(200)
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255
  const out = applyFinish({ width: 3, height: 3, rgba }, { ...identityFinish(), vignette: 100 })
  assert.equal(out.rgba[4 * 4], 200)
  assert.ok(out.rgba[0] < 200)
})

test("grain is deterministic and mono 100 equalizes the channels", () => {
  const rgba = new Uint8ClampedArray([128, 128, 128, 255])
  const once = applyFinish({ width: 1, height: 1, rgba }, { ...identityFinish(), grain: 100 })
  const twice = applyFinish({ width: 1, height: 1, rgba }, { ...identityFinish(), grain: 100 })
  assert.equal(once.rgba[0], twice.rgba[0])
  assert.notEqual(once.rgba[0], 128)
  const mono = applyFinish({ width: 1, height: 1, rgba: new Uint8ClampedArray([200, 10, 10, 255]) }, { ...identityFinish(), mono: 100 })
  assert.equal(mono.rgba[0], mono.rgba[1])
  assert.equal(mono.rgba[1], mono.rgba[2])
})

test("clarity lifts a bright pixel above a flat neighborhood", () => {
  const rgba = new Uint8ClampedArray(3 * 3 * 4)
  rgba.fill(40)
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255
  rgba[16] = 180
  rgba[17] = 180
  rgba[18] = 180
  const out = applyFinish({ width: 3, height: 3, rgba }, { ...identityFinish(), clarity: 100 })
  assert.ok(out.rgba[16] > 180)
})

const quietBand = { hue: 0, sat: 0, light: 0 }
const bands = (red: { hue: number; sat: number; light: number }) => ({
  red,
  yellow: quietBand,
  green: quietBand,
  cyan: quietBand,
  blue: quietBand,
  magenta: quietBand,
})

test("a mid curve lifts gray and a red band leaves blue alone", () => {
  assert.equal(applyCurve(0.5, identityCurve()), 0.5)
  assert.ok(applyCurve(0.5, [0, 25, 80, 75, 100]) > 0.6)
  const red = applyBands({ r: 0.8, g: 0.2, b: 0.2 }, bands({ hue: 0, sat: 50, light: 0 }))
  const blue = applyBands({ r: 0.2, g: 0.2, b: 0.8 }, bands({ hue: 0, sat: 50, light: 0 }))
  assert.ok(red.r > 0.8)
  assert.equal(blue.b, 0.8)
})

test("a red curve and a red hue leave the other channel and the other hue alone", () => {
  const gray = new Uint8ClampedArray([128, 128, 128, 255])
  const lifted = applyFinish(
    { width: 1, height: 1, rgba: gray },
    { ...identityFinish(), curves: { r: [0, 25, 80, 75, 100], g: identityCurve(), b: identityCurve() } },
  )
  assert.ok(lifted.rgba[0] > 150)
  assert.equal(lifted.rgba[1], 128)
  assert.equal(lifted.rgba[2], 128)
  const turned = applyBands({ r: 0.9, g: 0.1, b: 0.1 }, bands({ hue: 50, sat: 0, light: 0 }))
  const untouched = applyBands({ r: 0.1, g: 0.1, b: 0.9 }, bands({ hue: 50, sat: 0, light: 0 }))
  assert.ok(turned.b > 0.1)
  assert.equal(untouched.b, 0.9)
  const brighter = applyBands({ r: 0.6, g: 0.1, b: 0.1 }, bands({ hue: 0, sat: 0, light: 50 }))
  assert.ok(brighter.r > 0.6)
  assert.equal(applyBands({ r: 0.1, g: 0.1, b: 0.6 }, bands({ hue: 0, sat: 0, light: 50 })).b, 0.6)
})

test("a square crop of a tall photo keeps the forehead inside the frame", () => {
  const centered = idCrop(100, 200, 1, 1)
  assert.ok(centered.y * 200 > 12)
  const crop = cropKeepingFace(100, 200, 1, 1, 12, 70, 8)
  assert.ok(crop.y * 200 <= 12)
  assert.ok((crop.y + crop.h) * 200 >= 70)
  assert.ok(crop.y >= 0)
  assert.ok(crop.y + crop.h <= 1 + 1e-9)
})

test("a square photo cropped to 2:3 keeps the middle", () => {
  const crop = idCrop(1000, 1000, 2, 3)
  assert.ok(Math.abs(crop.x - 1 / 6) < 1e-9)
  assert.equal(crop.y, 0)
  assert.ok(Math.abs(crop.w - 2 / 3) < 1e-9)
  assert.equal(crop.h, 1)
})
