import assert from "node:assert/strict"
import test from "node:test"
import { clampMilli, emptyRecipe, identityFaceAdjust, SHAPE_CAP, STUDIO_LIMITS } from "./types"

test("identity texture is 100 and every other amount is 0", () => {
  const face = identityFaceAdjust()
  assert.equal(face.skin.texture, 100)
  assert.equal(face.skin.smooth, 0)
  assert.equal(face.skin.even, 0)
  for (const value of Object.values(face.shape)) assert.equal(value, 0)
  assert.equal(face.makeup.lip.hex, "#C45C6A")
  assert.equal(face.makeup.lip.amount, 0)
  assert.equal(face.makeup.blush.hex, "#E39A8D")
  assert.equal(face.makeup.blush.amount, 0)
  assert.equal(face.makeup.shadow.hex, "#8E6B86")
  assert.equal(face.makeup.shadow.amount, 0)
  assert.equal(face.makeup.liner, 0)
  assert.equal(face.makeup.brow, 0)
  assert.equal(face.makeup.teeth, 0)
  assert.equal(face.makeup.eyeBright, 0)
  const recipe = emptyRecipe()
  assert.deepEqual(recipe.faces, [])
  assert.equal(recipe.backgroundBlur, 0)
  assert.equal(recipe.light.exposure, 0)
  assert.equal(recipe.light.contrast, 0)
  assert.equal(recipe.light.warmth, 0)
  assert.equal(recipe.light.saturation, 0)
  assert.deepEqual(recipe.stickers, [])
  assert.deepEqual(recipe.texts, [])
  assert.deepEqual(recipe.spots, [])
  assert.deepEqual(recipe.liquify, [])
  assert.equal(recipe.hair, null)
  assert.equal(recipe.backgroundClear, false)
  assert.equal(recipe.border, null)
  assert.equal(recipe.frame.turns, 0)
  assert.equal(recipe.frame.flipX, false)
  assert.equal(recipe.frame.crop, null)
})

test("studio limits and shape caps match the spec", () => {
  assert.deepEqual(STUDIO_LIMITS, {
    maxFaces: 4,
    previewLongEdge: 1280,
    maxHistory: 50,
    maxStickers: 12,
    maxTexts: 8,
    maxPresets: 24,
    maxPresetName: 24,
    jpegQuality: 0.92,
    liveWidth: 1280,
    liveHeight: 720,
    minLiveFps: 24,
  })
  assert.deepEqual(SHAPE_CAP, {
    eye: 0.18,
    jaw: 0.08,
    cheek: 0.07,
    chin: 0.06,
    forehead: 0.05,
    nose: 0.1,
    lip: 0.12,
  })
})

test("clampMilli keeps unit in 0..100 and bipolar in -50..50", () => {
  assert.equal(clampMilli(140, "unit"), 100)
  assert.equal(clampMilli(-4, "unit"), 0)
  assert.equal(clampMilli(80, "bipolar"), 50)
  assert.equal(clampMilli(-80, "bipolar"), -50)
})
