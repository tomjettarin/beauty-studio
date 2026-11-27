import assert from "node:assert/strict"
import test from "node:test"
import { applyLook } from "./looks"
import { fillFacesIfEmpty } from "./recipe"
import { emptyRecipe } from "./types"

test("natural writes its fields and leaves jaw, stickers, and contrast alone", () => {
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.stickers = [{ id: "s", kind: "heart", anchor: "nose", dx: 0, dy: 0, scale: 40, face: "all" }]
  recipe.light.contrast = 12
  const next = applyLook(recipe, "natural", "all")
  assert.equal(next.faces[0].skin.smooth, 28)
  assert.equal(next.faces[0].skin.texture, 80)
  assert.equal(next.faces[0].skin.even, 18)
  assert.equal(next.faces[0].shape.eye, 6)
  assert.equal(next.faces[0].shape.jaw, 0)
  assert.equal(next.faces[0].makeup.teeth, 20)
  assert.equal(next.light.exposure, 4)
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
  assert.equal(next.backgroundBlur, 0)
  assert.equal(next.texts.length, 1)
})

test("studio and glam write every specified field", () => {
  const studio = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "studio", "all")
  assert.equal(studio.faces[0].skin.smooth, 48)
  assert.equal(studio.faces[0].skin.texture, 70)
  assert.equal(studio.faces[0].skin.even, 30)
  assert.equal(studio.faces[0].shape.eye, 12)
  assert.equal(studio.faces[0].shape.jaw, 10)
  assert.equal(studio.faces[0].makeup.teeth, 40)
  assert.equal(studio.faces[0].makeup.eyeBright, 25)
  assert.equal(studio.light.exposure, 8)
  assert.equal(studio.backgroundBlur, 12)

  const glam = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "glam", "all")
  assert.equal(glam.faces[0].skin.smooth, 70)
  assert.equal(glam.faces[0].skin.texture, 55)
  assert.equal(glam.faces[0].skin.even, 40)
  assert.equal(glam.faces[0].shape.eye, 22)
  assert.equal(glam.faces[0].shape.jaw, 18)
  assert.equal(glam.faces[0].shape.cheek, 14)
  assert.equal(glam.faces[0].makeup.lip.amount, 55)
  assert.equal(glam.faces[0].makeup.blush.amount, 30)
  assert.equal(glam.faces[0].makeup.teeth, 55)
  assert.equal(glam.faces[0].makeup.eyeBright, 35)
  assert.equal(glam.light.exposure, 8)
  assert.equal(glam.backgroundBlur, 0)
})

test("a look aimed at face 0 leaves face 1 untouched", () => {
  const next = applyLook(fillFacesIfEmpty(emptyRecipe(), 2), "natural", 0)
  assert.equal(next.faces[0].shape.eye, 6)
  assert.equal(next.faces[1].shape.eye, 0)
  assert.equal(next.faces[1].skin.smooth, 0)
})
