import assert from "node:assert/strict"
import test from "node:test"
import {
  CHIN,
  FACE_OVAL,
  FOREHEAD,
  INNER_LIP,
  IRIS_LEFT,
  IRIS_RIGHT,
  LEFT_BROW,
  LEFT_CHEEK,
  LEFT_EYE,
  LEFT_EYE_OUTER,
  LEFT_JAW,
  NOSE_LEFT,
  NOSE_RIGHT,
  OUTER_LIP,
  RIGHT_BROW,
  RIGHT_CHEEK,
  RIGHT_EYE,
  RIGHT_EYE_OUTER,
  RIGHT_JAW,
  interocular,
  mouthCenter,
  mouthHeight,
} from "./topology"

test("face oval is the 36-point MediaPipe ring", () => {
  assert.equal(FACE_OVAL.length, 36)
  assert.equal(FACE_OVAL[0], 10)
  assert.equal(FACE_OVAL[35], 109)
  assert.ok(FACE_OVAL.every((index) => index >= 0 && index <= 477))
})

test("every landmark ring matches the spec in order", () => {
  assert.deepEqual([...FACE_OVAL], [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109])
  assert.deepEqual([...LEFT_EYE], [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246])
  assert.deepEqual([...RIGHT_EYE], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466])
  assert.deepEqual([...OUTER_LIP], [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185])
  assert.deepEqual([...INNER_LIP], [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191])
  assert.deepEqual([...LEFT_BROW], [70, 63, 105, 66, 107, 55, 65, 52, 53, 46])
  assert.deepEqual([...RIGHT_BROW], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276])
  assert.equal(IRIS_LEFT, 468)
  assert.equal(IRIS_RIGHT, 473)
  assert.equal(NOSE_LEFT, 98)
  assert.equal(NOSE_RIGHT, 327)
  assert.equal(CHIN, 152)
  assert.equal(FOREHEAD, 10)
  assert.equal(LEFT_CHEEK, 50)
  assert.equal(RIGHT_CHEEK, 280)
  assert.equal(LEFT_JAW, 172)
  assert.equal(RIGHT_JAW, 397)
  assert.equal(LEFT_EYE_OUTER, 33)
  assert.equal(RIGHT_EYE_OUTER, 263)
})

test("mouth center and height are the midpoint and distance of points 13 and 14", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[13] = { x: 0, y: 10 }
  points[14] = { x: 6, y: 18 }
  assert.deepEqual(mouthCenter(points), { x: 3, y: 14 })
  assert.equal(mouthHeight(points), 10)
})

test("interocular is the distance from point 33 to point 263", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[33] = { x: 10, y: 0 }
  points[263] = { x: 50, y: 0 }
  assert.equal(interocular(points), 40)
})
