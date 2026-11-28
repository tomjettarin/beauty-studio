import assert from "node:assert/strict"
import test from "node:test"
import { renderCpu } from "./composite"
import { luma } from "./skin"
import { FACE_OVAL, LEFT_BROW, LEFT_EYE, NOSE_TIP, OUTER_LIP, RIGHT_BROW, RIGHT_EYE, interocular, type Point } from "./topology"
import { emptyRecipe, identityFaceAdjust } from "./types"
import { SKIN_CLASS_BODY, SKIN_CLASS_FACE, skinToneMask, whitenAt, whitenPixel } from "./whiten"

test("whitening lifts midtones more than highlights and does not clip", () => {
  const mid = { r: 0.48, g: 0.36, b: 0.3 }
  const high = { r: 0.9, g: 0.84, b: 0.78 }
  const midOut = whitenPixel(mid, { r: 0, g: 0, b: 0 }, 100, 255)
  const highOut = whitenPixel(high, { r: 0, g: 0, b: 0 }, 100, 255)
  assert.ok(luma(midOut) - luma(mid) > luma(highOut) - luma(high) + 0.02)
  assert.ok(highOut.r < 0.99 && highOut.g < 0.99 && highOut.b < 0.99)
  const yellow = (pixel: { r: number; g: number; b: number }) => (pixel.r + pixel.g) / 2 - pixel.b
  assert.ok(yellow(midOut) < yellow(mid) - 0.01)
  const chroma = (pixel: { r: number; g: number; b: number }) => Math.hypot(pixel.r - luma(pixel), pixel.b - luma(pixel))
  assert.ok(chroma(midOut) > chroma(mid) * 0.7)
})

test("a shared tone pulls a yellow face and a paler hand toward the same chroma", () => {
  const face = { r: 0.62, g: 0.42, b: 0.32 }
  const hand = { r: 0.55, g: 0.42, b: 0.36 }
  const flat = { r: 0, g: 0, b: 0 }
  const target = whitenPixel(face, flat, 100, 255)
  const faceOut = whitenPixel(face, flat, 100, 255, target)
  const handOut = whitenPixel(hand, flat, 100, 255, target)
  const chroma = (pixel: { r: number; g: number; b: number }) => {
    const y = luma(pixel)
    return { r: pixel.r - y, b: pixel.b - y }
  }
  const gap = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => Math.hypot(chroma(a).r - chroma(b).r, chroma(a).b - chroma(b).b)
  assert.ok(gap(faceOut, handOut) < gap(face, hand) * 0.55)
  assert.ok(luma(faceOut) > luma(face) + 0.05)
})

test("a zero mask or zero amount leaves the pixel, and texture is added back", () => {
  const src = { r: 0.6, g: 0.45, b: 0.38 }
  assert.deepEqual(whitenPixel(src, { r: 0.04, g: -0.03, b: 0.02 }, 0, 255), src)
  assert.deepEqual(whitenPixel(src, { r: 0.04, g: -0.03, b: 0.02 }, 100, 0), src)
  const detail = { r: 0.05, g: -0.04, b: 0.03 }
  const lifted = whitenPixel(src, detail, 100, 255)
  const flat = whitenPixel({ r: src.r - detail.r, g: src.g - detail.g, b: src.b - detail.b }, { r: 0, g: 0, b: 0 }, 100, 255)
  assert.ok(Math.abs(lifted.r - flat.r - detail.r) < 0.02)
  assert.ok(Math.abs(lifted.g - flat.g - detail.g) < 0.02)
  assert.ok(Math.abs(lifted.b - flat.b - detail.b) < 0.02)
})

test("the skin mask follows face color and stays off hair, lips, clothes, and background", () => {
  const width = 80
  const height = 80
  const rgba = new Uint8ClampedArray(width * height * 4)
  const person = new Uint8Array(width * height)
  const hair = new Uint8Array(width * height)
  const classes = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const skin = x < 52 && y < 58
      const rgb = skin ? [210, 160, 130] : [40, 70, 210]
      rgba[i * 4] = rgb[0]
      rgba[i * 4 + 1] = rgb[1]
      rgba[i * 4 + 2] = rgb[2]
      rgba[i * 4 + 3] = 255
      person[i] = x > 70 ? 0 : 255
      hair[i] = x < 8 ? 255 : 0
      classes[i] = skin ? SKIN_CLASS_FACE : 4
      if (x > 40 && x < 52 && y > 30) classes[i] = SKIN_CLASS_BODY
    }
  }
  const points = faceAt(32, 30, 14)
  const mask = skinToneMask(width, height, rgba, points, person, hair, classes)
  assert.ok((mask[22 * width + 32] ?? 0) > 200)
  assert.equal(mask[70 * width + 70], 0)
  assert.equal(mask[20 * width + 4], 0)
  assert.equal(mask[30 * width + 75], 0)
  assert.equal(mask[36 * width + 32], 0)
  const clothes = new Uint8Array(classes)
  clothes[22 * width + 32] = 4
  const rejected = skinToneMask(width, height, rgba, points, person, hair, clothes)
  assert.equal(rejected[22 * width + 32], 0)
})

test("the renderer changes skin and leaves clothes and background", () => {
  const width = 80
  const height = 80
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const skin = x < 52 && y < 58
      const rgb = skin ? [210, 160, 130] : [40, 70, 210]
      rgba[i * 4] = rgb[0]
      rgba[i * 4 + 1] = rgb[1]
      rgba[i * 4 + 2] = rgb[2]
      rgba[i * 4 + 3] = 255
    }
  }
  const points = faceAt(32, 30, 14)
  const face = identityFaceAdjust()
  face.skin.whiten = 100
  const recipe = emptyRecipe()
  recipe.faces = [face]
  const out = renderCpu({ width, height, rgba }, [{ points, score: 1, person: null, adjust: face }], recipe)
  const skinAt = (22 * width + 32) * 4
  const blueAt = (70 * width + 70) * 4
  const lipAt = (36 * width + 32) * 4
  assert.ok((out.rgba[skinAt] ?? 0) > (rgba[skinAt] ?? 0))
  assert.equal(out.rgba[blueAt], rgba[blueAt])
  assert.equal(out.rgba[blueAt + 1], rgba[blueAt + 1])
  assert.equal(out.rgba[blueAt + 2], rgba[blueAt + 2])
  assert.equal(out.rgba[lipAt], rgba[lipAt])
  assert.equal(out.rgba[lipAt + 2], rgba[lipAt + 2])
})

test("a person mask that misses the nose falls back to skin color", () => {
  const width = 200
  const height = 200
  const rgba = new Uint8ClampedArray(width * height * 4)
  const person = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const skin = x < 52 && y < 58
      const rgb = skin ? [210, 160, 130] : [40, 70, 210]
      rgba[i * 4] = rgb[0]
      rgba[i * 4 + 1] = rgb[1]
      rgba[i * 4 + 2] = rgb[2]
      rgba[i * 4 + 3] = 255
    }
  }
  rgba[(180 * width + 180) * 4] = 210
  rgba[(180 * width + 180) * 4 + 1] = 160
  rgba[(180 * width + 180) * 4 + 2] = 130
  const points = faceAt(32, 30, 14)
  const mask = skinToneMask(width, height, rgba, points, person, null, null)
  assert.ok((mask[22 * width + 32] ?? 0) > 200)
  assert.equal(mask[70 * width + 70], 0)
  assert.equal(mask[180 * width + 180], 0)
  assert.ok(interocular(points) > 0)
})

test("whitening follows the nearer face", () => {
  const left = faceAt(20, 20, 8)
  const right = faceAt(80, 20, 8)
  const near = whitenAt(20, 24, [
    { points: left, amount: 100 },
    { points: right, amount: 0 },
  ])
  const far = whitenAt(80, 24, [
    { points: left, amount: 100 },
    { points: right, amount: 0 },
  ])
  assert.ok(near > 80)
  assert.ok(far < 5)
})

function faceAt(cx: number, cy: number, radius: number): Point[] {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  place(points, FACE_OVAL, cx, cy, radius, radius * 1.2)
  place(points, OUTER_LIP, cx, cy + radius * 0.45, radius * 0.28, radius * 0.16)
  place(points, LEFT_EYE, cx - radius * 0.35, cy - radius * 0.15, radius * 0.16, radius * 0.08)
  place(points, RIGHT_EYE, cx + radius * 0.35, cy - radius * 0.15, radius * 0.16, radius * 0.08)
  place(points, LEFT_BROW, cx - radius * 0.35, cy - radius * 0.35, radius * 0.18, radius * 0.05)
  place(points, RIGHT_BROW, cx + radius * 0.35, cy - radius * 0.35, radius * 0.18, radius * 0.05)
  points[NOSE_TIP] = { x: cx, y: cy + radius * 0.1 }
  return points
}

function place(points: Point[], indices: readonly number[], cx: number, cy: number, rx: number, ry: number) {
  indices.forEach((index, i) => {
    const angle = (i / indices.length) * Math.PI * 2 - Math.PI / 2
    points[index] = { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry }
  })
}
