import assert from "node:assert/strict"
import test from "node:test"
import { framedSize, sourcePixel } from "./frame"

test("one turn swaps the axes", () => {
  assert.deepEqual(framedSize(2, 5, { turns: 1, flipX: false, crop: null }), { width: 5, height: 2 })
})

test("a zero-size crop is ignored", () => {
  const frame = { turns: 0 as const, flipX: false, crop: { x: 0, y: 0, w: 0, h: 1 } }
  assert.deepEqual(framedSize(4, 4, frame), { width: 4, height: 4 })
  assert.deepEqual(sourcePixel(1, 1, 4, 4, frame), { x: 1, y: 1 })
})

test("flipX reads the opposite source column", () => {
  assert.deepEqual(sourcePixel(0, 1, 4, 4, { turns: 0, flipX: true, crop: null }), { x: 3, y: 1 })
})
