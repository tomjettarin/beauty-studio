import assert from "node:assert/strict"
import test from "node:test"
import { clipStickers, clipTexts, compositeBackground, paintBackdrop, stickerPose } from "./overlay"
import { STUDIO_LIMITS } from "./types"

test("a backdrop color replaces only the pixels outside the person", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255])
  const image = { width: 2, height: 1, rgba }
  assert.equal(paintBackdrop(image, null, "#ff0000"), image)
  const out = paintBackdrop(image, new Uint8Array([255, 0]), "#ff0000")
  assert.equal(out.rgba[0], 10)
  assert.equal(out.rgba[4], 255)
  assert.equal(out.rgba[5], 0)
  assert.equal(out.rgba[6], 0)
})

test("blur amount 0 keeps the sharp pixel even outside the person", () => {
  const sharp = { r: 0.2, g: 0.2, b: 0.2 }
  const blurred = { r: 1, g: 0, b: 0 }
  assert.deepEqual(compositeBackground(sharp, blurred, 0, 0), sharp)
})

test("a nose sticker at scale 100 is 40 percent of the interocular distance", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[1] = { x: 10, y: 10 }
  points[33] = { x: 0, y: 0 }
  points[263] = { x: 40, y: 0 }
  const pose = stickerPose(points, { id: "s", kind: "heart", anchor: "nose", dx: 0, dy: 0, scale: 100, face: 0 })
  assert.equal(pose.size, 16)
  assert.equal(pose.x, 10)
  assert.equal(pose.y, 10)
})

test("stickers and texts stop at the studio limits", () => {
  const stickers = Array.from({ length: 20 }, (_, index) => ({
    id: String(index),
    kind: "star" as const,
    anchor: "nose" as const,
    dx: 0,
    dy: 0,
    scale: 10,
    face: "all" as const,
  }))
  const texts = Array.from({ length: 12 }, (_, index) => ({
    id: String(index),
    body: "ก",
    x: 0,
    y: 0,
    size: 10,
    hex: "#111111",
  }))
  assert.equal(clipStickers(stickers).length, STUDIO_LIMITS.maxStickers)
  assert.equal(clipTexts(texts).length, STUDIO_LIMITS.maxTexts)
})
