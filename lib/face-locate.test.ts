import assert from "node:assert/strict"
import test from "node:test"
import {
  MIN_FACE_FRACTION,
  TILE_FACE_FRACTION,
  dedupeBoxes,
  expandBox,
  faceTiles,
  iou,
  mapNormalized,
  type Box,
} from "./face-locate"

test("a 2.5% face anywhere on a 4096-tall frame sits inside a tile large enough to detect", () => {
  const width = 3072
  const height = 4096
  const tiles = faceTiles(width, height)
  const [whole, ...grid] = tiles
  assert.deepEqual(whole, { x: 0, y: 0, width, height })
  assert.ok(grid.length >= 40 && grid.length <= 120, `tile count ${grid.length}`)
  const face = Math.round(height * MIN_FACE_FRACTION)
  const step = Math.max(1, Math.floor(face / 2))
  for (let y = 0; y <= height - face; y += step) {
    for (let x = 0; x <= width - face; x += step) {
      const box = { x, y, width: face, height: face }
      const hit = grid.some((tile) => contains(tile, box) && face / tile.height >= TILE_FACE_FRACTION - 0.02)
      assert.equal(hit, true, `no tile covers ${x},${y}`)
    }
  }
})

test("normalized crop landmarks map back onto the full image", () => {
  const crop = { x: 1000, y: 2000, width: 400, height: 500 }
  const point = mapNormalized(0.25, 0.5, crop)
  assert.equal(point.x, 1100)
  assert.equal(point.y, 2250)
  assert.deepEqual(mapNormalized(0, 0, crop), { x: 1000, y: 2000 })
  assert.deepEqual(mapNormalized(1, 1, crop), { x: 1400, y: 2500 })
})

test("an expanded box stays inside the image and overlapping boxes collapse", () => {
  const grown = expandBox({ x: 2, y: 3, width: 10, height: 10 }, 30, 40, 0.6)
  assert.ok(grown.x >= 0 && grown.y >= 0)
  assert.ok(grown.x + grown.width <= 30)
  assert.ok(grown.y + grown.height <= 40)
  assert.ok(grown.width > 10 && grown.height > 10)
  const boxes = dedupeBoxes([
    { box: { x: 0, y: 0, width: 10, height: 10 }, score: 0.4 },
    { box: { x: 2, y: 2, width: 10, height: 10 }, score: 0.9 },
    { box: { x: 40, y: 40, width: 10, height: 10 }, score: 0.5 },
  ])
  assert.equal(boxes.length, 2)
  assert.equal(boxes[0]?.score, 0.9)
  assert.ok(iou(boxes[0].box, { x: 2, y: 2, width: 10, height: 10 }) > 0.3)
})

function contains(tile: Box, box: Box): boolean {
  return box.x >= tile.x && box.y >= tile.y && box.x + box.width <= tile.x + tile.width && box.y + box.height <= tile.y + tile.height
}
