import assert from "node:assert/strict"
import test from "node:test"
import { identityFaceAdjust } from "./types"
import { fadePoints, livePreviewSize, scaleAdjust, smoothPoints } from "./live"

test("a face missing for 150 ms no longer returns points", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 1, y: 1 }))
  assert.equal(fadePoints(points, 150), null)
  assert.equal(fadePoints(points, 0)?.length, 478)
  assert.equal(fadePoints(null, 0), null)
})

test("a fading face returns identity at zero and the original adjust at full strength", () => {
  const adjust = identityFaceAdjust()
  adjust.shape.eye = 40
  adjust.skin.smooth = 80
  adjust.skin.texture = 40
  assert.equal(scaleAdjust(adjust, 0).shape.eye, 0)
  assert.equal(scaleAdjust(adjust, 0).skin.smooth, 0)
  assert.equal(scaleAdjust(adjust, 0).skin.texture, 100)
  assert.equal(scaleAdjust(adjust, 1).shape.eye, 40)
  assert.equal(scaleAdjust(adjust, 1).skin.texture, 40)
  assert.equal(scaleAdjust(adjust, 0.5).shape.eye, 20)
  assert.equal(scaleAdjust(adjust, 0.5).skin.texture, 70)
})

test("the live view is smaller than a 720p frame and the first smoothed sample is kept", () => {
  const size = livePreviewSize(1280, 720)
  assert.equal(Math.max(size.width, size.height), 480)
  const smoothed = smoothPoints(null, [{ x: 4, y: 9 }], 0.016)
  assert.equal(smoothed.points[0]?.x, 4)
  assert.equal(smoothPoints(smoothed.state, [{ x: 4, y: 9 }], 0.016).points[0]?.y, 9)
})
