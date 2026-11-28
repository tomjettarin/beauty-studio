import assert from "node:assert/strict"
import test from "node:test"
import { applyLook } from "./looks"
import { fillFacesIfEmpty } from "./recipe"
import { emptyRecipe } from "./types"

test("natural writes its fields and leaves jaw, stickers, and contrast alone", () => {
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.stickers = [{ id: "s", kind: "heart", anchor: "nose", dx: 0, dy: 0, scale: 40, face: "all" }]
  recipe.light.contrast = 12
  recipe.light.warmth = 14
  const next = applyLook(recipe, "natural", "all")
  assert.equal(next.faces[0].skin.smooth, 46)
  assert.equal(next.faces[0].skin.texture, 68)
  assert.equal(next.faces[0].skin.even, 34)
  assert.equal(next.faces[0].skin.whiten, 16)
  assert.equal(next.faces[0].shape.eye, 14)
  assert.equal(next.faces[0].shape.jaw, 0)
  assert.equal(next.faces[0].makeup.teeth, 36)
  assert.equal(next.faces[0].makeup.lip.amount, 28)
  assert.equal(next.faces[0].makeup.blush.amount, 24)
  assert.equal(next.light.exposure, 14)
  assert.equal(next.light.saturation, 12)
  assert.equal(next.light.warmth, 0)
  assert.equal(next.light.contrast, 12)
  assert.equal(next.stickers.length, 1)
})

test("off returns the targeted face to identity without deleting text", () => {
  const recipe = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "glam", "all")
  recipe.backgroundBlur = 12
  recipe.texts = [{ id: "t", body: "ก", x: 0, y: 0, size: 10, hex: "#111111" }]
  const next = applyLook(recipe, "off", "all")
  assert.equal(next.faces[0].skin.smooth, 0)
  assert.equal(next.faces[0].skin.texture, 100)
  assert.equal(next.faces[0].shape.eye, 0)
  assert.equal(next.light.exposure, 0)
  assert.equal(next.light.saturation, 0)
  assert.equal(next.light.warmth, 0)
  assert.equal(next.backgroundBlur, 0)
  assert.equal(next.texts.length, 1)
})

test("studio and glam write every specified field", () => {
  const studio = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "studio", "all")
  assert.equal(studio.faces[0].skin.smooth, 72)
  assert.equal(studio.faces[0].skin.texture, 48)
  assert.equal(studio.faces[0].skin.even, 52)
  assert.equal(studio.faces[0].skin.whiten, 28)
  assert.equal(studio.faces[0].shape.eye, 24)
  assert.equal(studio.faces[0].shape.jaw, 20)
  assert.equal(studio.faces[0].shape.cheek, 14)
  assert.equal(studio.faces[0].makeup.teeth, 58)
  assert.equal(studio.faces[0].makeup.eyeBright, 45)
  assert.equal(studio.faces[0].makeup.lip.amount, 46)
  assert.equal(studio.faces[0].makeup.blush.amount, 36)
  assert.equal(studio.light.exposure, 20)
  assert.equal(studio.light.saturation, 18)
  assert.equal(studio.light.warmth, 8)
  assert.equal(studio.backgroundBlur, 30)

  const glam = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "glam", "all")
  assert.equal(glam.faces[0].skin.smooth, 90)
  assert.equal(glam.faces[0].skin.texture, 32)
  assert.equal(glam.faces[0].skin.even, 68)
  assert.equal(glam.faces[0].skin.whiten, 0)
  assert.equal(applyLook(glam, "off", "all").faces[0].skin.whiten, 0)
  assert.equal(glam.faces[0].shape.eye, 38)
  assert.equal(glam.faces[0].shape.jaw, 32)
  assert.equal(glam.faces[0].shape.cheek, 26)
  assert.equal(glam.faces[0].makeup.lip.amount, 82)
  assert.equal(glam.faces[0].makeup.blush.amount, 64)
  assert.equal(glam.faces[0].makeup.teeth, 80)
  assert.equal(glam.faces[0].makeup.eyeBright, 60)
  assert.equal(glam.light.exposure, 22)
  assert.equal(glam.light.saturation, 28)
  assert.equal(glam.light.warmth, 14)
  assert.equal(glam.backgroundBlur, 0)
  assert.equal(applyLook(studio, "glam", "all").backgroundBlur, 0)
  assert.equal(applyLook(studio, "natural", "all").backgroundBlur, 0)
})

test("a look aimed at face 0 leaves face 1 untouched", () => {
  const next = applyLook(fillFacesIfEmpty(emptyRecipe(), 2), "natural", 0)
  assert.equal(next.faces[0].shape.eye, 14)
  assert.equal(next.faces[1].shape.eye, 0)
  assert.equal(next.faces[1].skin.smooth, 0)
})
