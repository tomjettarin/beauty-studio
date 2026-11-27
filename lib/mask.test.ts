import assert from "node:assert/strict"
import test from "node:test"
import { skinMask } from "./mask"
import { FACE_OVAL, INNER_LIP, LEFT_BROW, LEFT_EYE, OUTER_LIP, RIGHT_BROW, RIGHT_EYE } from "./topology"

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
