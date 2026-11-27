import assert from "node:assert/strict"
import test from "node:test"
import { stickerShade } from "./sticker-art"
import { clipStickers, clipTexts, compositeBackground, cutoutPerson, paintBackdrop, paintPhotoBackdrop, paintScene, pickLayer, stickerContains, stickerPose } from "./overlay"
import { emptyRecipe } from "./types"
import { STICKER_KINDS } from "./types"
import { STUDIO_LIMITS } from "./types"

test("a cutout clears the background and a photo replaces only that part", () => {
  const rgba = new Uint8ClampedArray([10, 10, 10, 255, 20, 20, 20, 255])
  const image = { width: 2, height: 1, rgba }
  const person = new Uint8Array([255, 0])
  const cut = cutoutPerson(image, person)
  assert.equal(cut.rgba[3], 255)
  assert.equal(cut.rgba[7], 0)
  const photo = { width: 1, height: 1, rgba: new Uint8ClampedArray([0, 0, 255, 255]) }
  const replaced = paintPhotoBackdrop(image, person, photo)
  assert.equal(replaced.rgba[0], 10)
  assert.equal(replaced.rgba[6], 255)
})

test("a flower sticker covers its center and not a far corner", () => {
  assert.ok(STICKER_KINDS.length >= 40)
  assert.equal(stickerContains("flower", 0, 0), true)
  assert.equal(stickerContains("flower", 2, 2), false)
  assert.equal(stickerContains("cat", 0, 0), true)
  for (const kind of STICKER_KINDS.slice(20)) {
    let covered = 0
    for (let y = -0.9; y <= 0.9; y += 0.1) {
      for (let x = -0.9; x <= 0.9; x += 0.1) if (stickerContains(kind, x, y)) covered += 1
    }
    assert.ok(covered >= 8, kind)
    assert.equal(stickerContains(kind, 2, 2), false)
  }
  assert.equal(stickerContains("ears", 0, -0.4), false)
  assert.equal(stickerContains("ears", 0.42, -0.4), true)
  assert.equal(stickerContains("hearts", 0, 0), false)
  assert.equal(stickerContains("hearts", -0.38, 0.02), true)
})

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

test("illustrated stickers use more than one color", () => {
  const face = stickerShade("cat", 0, 0.2)
  const eye = stickerShade("cat", 0.15, 0.02)
  const heart = stickerShade("heart", 0, 0)
  assert.notEqual(face.r, eye.r)
  assert.notEqual(heart.r, face.r)
})

test("white text with an outline leaves a dark edge", () => {
  const width = 80
  const height = 40
  const rgba = new Uint8ClampedArray(width * height * 4)
  rgba.fill(255)
  const recipe = emptyRecipe()
  recipe.texts = [{ id: "t", body: "A", x: 0, y: 0, size: 50, hex: "#ffffff", outline: true, shadow: true }]
  const out = paintScene({ width, height, rgba }, [], recipe)
  let dark = 0
  for (let i = 0; i < out.rgba.length; i += 4) if (out.rgba[i] < 80) dark += 1
  assert.ok(dark > 0)
})

test("a sticker can be grabbed, scaled, and rotated from its handles", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 40, y: 40 }))
  points[1] = { x: 40, y: 40 }
  points[33] = { x: 20, y: 40 }
  points[263] = { x: 60, y: 40 }
  const sticker = { id: "s", kind: "heart" as const, anchor: "nose" as const, dx: 0, dy: 0, scale: 100, turn: 0, face: 0 as const }
  const pose = stickerPose(points, sticker)
  const selected = { kind: "sticker" as const, id: "s" }
  const faces = [{ points }]
  const body = pickLayer(80, 80, faces, [sticker], [], pose.x, pose.y, selected)
  assert.equal(body?.mode, "move")
  const corner = pose.rotation + Math.PI / 4
  const scale = pickLayer(80, 80, faces, [sticker], [], pose.x + Math.cos(corner) * pose.size, pose.y + Math.sin(corner) * pose.size, selected)
  assert.equal(scale?.mode, "scale")
  const up = pose.rotation - Math.PI / 2
  const rotate = pickLayer(80, 80, faces, [sticker], [], pose.x + Math.cos(up) * pose.size * 1.35, pose.y + Math.sin(up) * pose.size * 1.35, selected)
  assert.equal(rotate?.mode, "rotate")
  const turned = stickerPose(points, { ...sticker, turn: Math.PI / 2 })
  assert.ok(Math.abs(turned.rotation - pose.rotation - Math.PI / 2) < 1e-6)
})
