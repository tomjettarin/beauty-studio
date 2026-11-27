import assert from "node:assert/strict"
import test from "node:test"
import { CHIN } from "./topology"
import { identityFaceAdjust } from "./types"
import { displacementAt, liquifyAt, warpField } from "./warp"

test("eye +50 at (10,0) samples backward by about a quarter pixel when the eye is 10 px wide", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[468] = { x: 0, y: 0 }
  points[33] = { x: -5, y: 0 }
  points[133] = { x: 5, y: 0 }
  const shape = identityFaceAdjust().shape
  shape.eye = 50
  const pull = displacementAt(10, 0, points, shape)
  assert.ok(Math.abs(pull.dx - -0.24687958) < 1e-4)
  assert.equal(pull.dy, 0)
})

test("a zero person weight kills a max eye pull", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[468] = { x: 0, y: 0 }
  points[33] = { x: -5, y: 0 }
  points[133] = { x: 5, y: 0 }
  const shape = identityFaceAdjust().shape
  shape.eye = 50
  const person = new Uint8Array(11)
  const field = warpField(11, 1, [{ points, shape, person }], 1)
  assert.equal(field.data[10 * 2], 0)
  assert.equal(field.data[10 * 2 + 1], 0)
})

test("an identity shape produces a zero field", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 8, y: 8 }))
  const field = warpField(4, 4, [{ points, shape: identityFaceAdjust().shape, person: null }], 2)
  assert.ok(field.data.every((value) => value === 0))
})

test("jaw +50 at point 172 moves 3.2 px toward a vertical midline", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[33] = { x: 80, y: 80 }
  points[263] = { x: 120, y: 80 }
  points[10] = { x: 100, y: 0 }
  points[152] = { x: 100, y: 200 }
  points[172] = { x: 80, y: 120 }
  const shape = identityFaceAdjust().shape
  shape.jaw = 50
  const pull = displacementAt(80, 120, points, shape)
  assert.ok(Math.abs(pull.dx - 3.2) < 1e-4)
  assert.equal(pull.dy, 0)
})

test("a liquify push moves the center and leaves a far pixel alone", () => {
  const center = liquifyAt(10, 10, [{ mode: "push", x: 10, y: 10, radius: 8, dx: 4, dy: 0 }])
  const far = liquifyAt(40, 40, [{ mode: "push", x: 10, y: 10, radius: 8, dx: 4, dy: 0 }])
  const shrink = liquifyAt(14, 10, [{ mode: "shrink", x: 10, y: 10, radius: 8, dx: 0, dy: 0 }])
  assert.equal(center.dx, 4)
  assert.equal(far.dx, 0)
  assert.ok(shrink.dx < 0)
})

test("a max face shape leaves a hand two interocular lengths below the chin unmoved", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 40, y: 40 }))
  points[33] = { x: 20, y: 40 }
  points[263] = { x: 60, y: 40 }
  points[CHIN] = { x: 40, y: 70 }
  const shape = identityFaceAdjust().shape
  shape.jaw = 50
  shape.cheek = 50
  shape.chin = 50
  shape.forehead = 50
  shape.nose = 50
  shape.eye = 50
  shape.lip = 50
  const hand = displacementAt(40, 70 + 80, points, shape)
  assert.equal(hand.dx, 0)
  assert.equal(hand.dy, 0)
  const person = new Uint8Array(200 * 40)
  person.fill(255)
  const field = warpField(40, 200, [{ points, shape, person }], 1)
  const index = (150 * 40 + 20) * 2
  assert.equal(field.data[index], 0)
  assert.equal(field.data[index + 1], 0)
})
