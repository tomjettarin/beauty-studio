import assert from "node:assert/strict"
import test from "node:test"
import { renderCpu, type Image } from "./composite"
import { fillFacesIfEmpty } from "./recipe"
import { emptyRecipe } from "./types"
import { FACE_OVAL, LEFT_EYE, OUTER_LIP, RIGHT_EYE } from "./topology"

test("an identity recipe returns every source pixel", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 1, 2, 3, 255])
  const source = { width: 2, height: 2, rgba }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  assert.deepEqual(out.rgba, rgba)
})

test("a rejected face score does not move pixels when only the jaw slider is set", () => {
  const rgba = new Uint8ClampedArray(16)
  rgba.fill(255)
  const source = { width: 2, height: 2, rgba }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].shape.jaw = 50
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 0.4, person: null }], recipe)
  assert.deepEqual(out.rgba, rgba)
})

test("lipstick on face 0 leaves the other pixel alone", () => {
  const rgba = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255])
  const source = { width: 2, height: 1, rgba }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 2)
  recipe.faces[0].makeup.lip.amount = 100
  recipe.faces[0].makeup.lip.hex = "#000000"
  const left = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  OUTER_LIP.forEach((index, i) => {
    const angle = (i / OUTER_LIP.length) * Math.PI * 2
    left[index] = { x: Math.cos(angle) * 0.8, y: Math.sin(angle) * 0.8 }
  })
  const right = Array.from({ length: 478 }, () => ({ x: 4, y: 4 }))
  const out = renderCpu(
    source,
    [
      { points: left, adjust: recipe.faces[0], score: 1, person: null },
      { points: right, adjust: recipe.faces[1], score: 1, person: null },
    ],
    recipe,
  )
  assert.equal(out.rgba[4], 255)
  assert.notEqual(out.rgba[0], 255)
})

test("blush and liner change only their own regions", () => {
  const size = 128
  const rgba = new Uint8ClampedArray(size * size * 4)
  rgba.fill(255)
  const source: Image = { width: size, height: size, rgba }
  const points = Array.from({ length: 478 }, () => ({ x: 64, y: 64 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 64 + Math.cos(angle) * 60, y: 64 + Math.sin(angle) * 60 }
  })
  LEFT_EYE.forEach((index, i) => {
    const x = 14 + ((i % 8) / 7) * 100
    points[index] = { x, y: i < 8 ? 70 : 40 }
  })
  points[33] = { x: 14, y: 40 }
  points[133] = { x: 114, y: 40 }
  points[263] = { x: 114, y: 40 }
  RIGHT_EYE.forEach((index) => {
    points[index] = { x: 4, y: 4 }
  })
  points[50] = { x: 40, y: 96 }
  points[280] = { x: 88, y: 96 }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  const face = recipe.faces[0]
  face.makeup.blush.hex = "#000000"
  face.makeup.blush.amount = 100
  face.makeup.liner = 100
  const out = renderCpu(source, [{ points, adjust: face, score: 1, person: null }], recipe)
  const at = (x: number, y: number) => out.rgba[(y * size + x) * 4]
  assert.notEqual(at(40, 96), 255)
  assert.notEqual(at(64, 40), 255)
  assert.equal(at(64, 70), 255)
  assert.equal(at(2, 2), 255)
})

test("light still changes a faceless photo", () => {
  const rgba = new Uint8ClampedArray([128, 128, 128, 255])
  const source = { width: 1, height: 1, rgba }
  const recipe = emptyRecipe()
  recipe.light.exposure = 50
  const out = renderCpu(source, [], recipe)
  assert.notEqual(out.rgba[0], 128)
})
