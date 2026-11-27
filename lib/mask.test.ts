import assert from "node:assert/strict"
import test from "node:test"
import { skinMask } from "./mask"
import { FACE_OVAL, INNER_LIP, LEFT_BROW, LEFT_EYE, NOSE_LEFT, NOSE_RIGHT, OUTER_LIP, RIGHT_BROW, RIGHT_EYE } from "./topology"

test("the skin edge softens further when the interocular distance grows", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 1, y: 1 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 24 + Math.cos(angle) * 10, y: 24 + Math.sin(angle) * 10 }
  })
  const outside = 24 * 48 + 40
  const narrow = skinMask(48, 48, points, 0)
  const wide = skinMask(48, 48, points, 250)
  assert.ok(wide[outside] > narrow[outside])
  assert.ok(narrow[24 * 48 + 24] > 200)
})

test("lips, brows, and nostrils stay out of the skin mask", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 1, y: 1 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 40 + Math.cos(angle) * 34, y: 40 + Math.sin(angle) * 34 }
  })
  placeRing(points, OUTER_LIP, 40, 52, 8)
  placeRing(points, LEFT_BROW, 22, 28, 6)
  points[NOSE_LEFT] = { x: 28, y: 40 }
  points[NOSE_RIGHT] = { x: 52, y: 40 }
  for (const index of [...LEFT_EYE, ...RIGHT_EYE, ...RIGHT_BROW, ...INNER_LIP]) points[index] = { x: 1, y: 1 }
  const mask = skinMask(80, 80, points, 50)
  assert.equal(mask[52 * 80 + 40], 0)
  assert.equal(mask[28 * 80 + 22], 0)
  assert.equal(mask[40 * 80 + 28], 0)
  assert.equal(mask[40 * 80 + 52], 0)
  assert.ok(mask[40 * 80 + 40] > 0)
})

function placeRing(points: { x: number; y: number }[], indices: readonly number[], cx: number, cy: number, radius: number) {
  indices.forEach((index, i) => {
    const angle = (i / indices.length) * Math.PI * 2
    points[index] = { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius }
  })
}

test("a pixel inside the eye ring is outside the skin mask", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 16, y: 16 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 16 + Math.cos(angle) * 14, y: 16 + Math.sin(angle) * 14 }
  })
  LEFT_EYE.forEach((index, i) => {
    const angle = (i / LEFT_EYE.length) * Math.PI * 2
    points[index] = { x: 16 + Math.cos(angle) * 8, y: 10 + Math.sin(angle) * 8 }
  })
  for (const index of [...RIGHT_EYE, ...OUTER_LIP, ...INNER_LIP, ...LEFT_BROW, ...RIGHT_BROW]) {
    points[index] = { x: 1, y: 1 }
  }
  points[98] = { x: 1, y: 1 }
  points[327] = { x: 1, y: 1 }
  const mask = skinMask(32, 32, points, 20)
  assert.equal(mask[10 * 32 + 16], 0)
  assert.ok(mask[16 * 32 + 16] > 0)
})
