import assert from "node:assert/strict"
import test from "node:test"
import { renderCpu, type Image } from "./composite"
import { fillFacesIfEmpty } from "./recipe"
import { warpField } from "./warp"
import { emptyRecipe } from "./types"
import { FACE_OVAL, LEFT_EYE, OUTER_LIP, RIGHT_EYE } from "./topology"

function noisyImage(size: number): Image {
  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = (i * 17) % 256
    rgba[i * 4 + 1] = (i * 29) % 256
    rgba[i * 4 + 2] = (i * 13) % 256
    rgba[i * 4 + 3] = 255
  }
  return { width: size, height: size, rgba }
}

function placedFace(size: number) {
  const points = Array.from({ length: 478 }, () => ({ x: size / 2, y: size / 2 }))
  const center = size / 2
  const radius = size * 0.36
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: center + Math.cos(angle) * radius, y: center + Math.sin(angle) * radius }
  })
  points[33] = { x: center - radius * 0.35, y: center - radius * 0.1 }
  points[133] = { x: center - radius * 0.08, y: center - radius * 0.1 }
  points[263] = { x: center + radius * 0.35, y: center - radius * 0.1 }
  points[362] = { x: center + radius * 0.08, y: center - radius * 0.1 }
  points[468] = { x: (points[33].x + points[133].x) / 2, y: points[33].y }
  points[473] = { x: (points[263].x + points[362].x) / 2, y: points[263].y }
  return points
}

test("an identity recipe returns every source pixel of a noisy portrait", () => {
  const source = noisyImage(48)
  const points = placedFace(48)
  const span = Math.max(...points.map((point) => point.x)) - Math.min(...points.map((point) => point.x))
  assert.ok(source.width >= 32)
  assert.ok(span > 20)
  assert.notEqual(source.rgba[0], source.rgba[16])
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  assert.deepEqual(out.rgba, source.rgba)
})

test("a rejected face score does not move pixels when only the jaw slider is set", () => {
  const source = noisyImage(48)
  const points = placedFace(48)
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].shape.jaw = 50
  const held = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 0.4, person: null }], recipe)
  const moved = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  assert.deepEqual(held.rgba, source.rgba)
  assert.notDeepEqual(moved.rgba, source.rgba)
})

test("a missing person mask uses the same oval falloff as the warp field", () => {
  const source = noisyImage(48)
  const points = placedFace(48)
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].shape.jaw = 50
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  const field = warpField(48, 48, [{ points, shape: recipe.faces[0].shape, person: null }], 1)
  const index = 5 * 48 + 14
  assert.ok(Math.hypot(field.data[index * 2], field.data[index * 2 + 1]) < 0.05)
  assert.equal(out.rgba[index * 4], source.rgba[index * 4])
  assert.notDeepEqual(out.rgba, source.rgba)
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
  RIGHT_EYE.forEach((index, i) => {
    const angle = (i / RIGHT_EYE.length) * Math.PI * 2
    points[index] = { x: 100 + Math.cos(angle) * 6, y: 40 + Math.sin(angle) * 4 }
  })
  points[263] = { x: 114, y: 40 }
  points[362] = { x: 90, y: 40 }
  points[50] = { x: 30, y: 50 }
  points[280] = { x: 100, y: 50 }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  const face = recipe.faces[0]
  face.makeup.blush.hex = "#000000"
  face.makeup.blush.amount = 100
  face.makeup.liner = 100
  const out = renderCpu(source, [{ points, adjust: face, score: 1, person: null }], recipe)
  const at = (x: number, y: number) => out.rgba[(y * size + x) * 4]
  assert.notEqual(at(14, 98), 255)
  assert.equal(at(64, 64), 255)
  assert.notEqual(at(64, 40), 255)
  assert.equal(at(64, 110), 255)
  assert.equal(at(2, 2), 255)
})

test("background blur changes only pixels the person mask leaves open", () => {
  const size = 32
  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = (i * 37) % 256
    rgba[i * 4 + 1] = (i * 13) % 256
    rgba[i * 4 + 2] = 128
    rgba[i * 4 + 3] = 255
  }
  const person = new Uint8Array(size * size)
  person.fill(255)
  for (let y = 0; y < size; y++) person[y * size + (size - 1)] = 0
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.backgroundBlur = 100
  const points = Array.from({ length: 478 }, () => ({ x: 8, y: 8 }))
  const out = renderCpu({ width: size, height: size, rgba }, [{ points, adjust: recipe.faces[0], score: 1, person }], recipe)
  const kept = (8 * size + 8) * 4
  const opened = (16 * size + 31) * 4
  assert.equal(out.rgba[kept], rgba[kept])
  assert.notEqual(out.rgba[opened], rgba[opened])
})

test("a heart sticker and a text layer are painted onto the photo", () => {
  const size = 64
  const rgba = new Uint8ClampedArray(size * size * 4)
  rgba.fill(255)
  const points = Array.from({ length: 478 }, () => ({ x: 4, y: 4 }))
  points[1] = { x: 16, y: 16 }
  points[33] = { x: 0, y: 16 }
  points[263] = { x: 40, y: 16 }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.stickers = [{ id: "h", kind: "heart", anchor: "nose", dx: 0, dy: 0, scale: 100, face: 0 }]
  recipe.texts = [{ id: "t", body: "A", x: 0, y: 0, size: 50, hex: "#000000" }]
  const out = renderCpu({ width: size, height: size, rgba }, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  const darkNear = (x: number, y: number, reach: number) => {
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const px = x + dx
        const py = y + dy
        if (px < 0 || py < 0 || px >= size || py >= size) continue
        if (out.rgba[(py * size + px) * 4] < 250) return true
      }
    }
    return false
  }
  assert.equal(darkNear(16, 16, 8), true)
  assert.equal(darkNear(32, 32, 8), true)
  assert.equal(out.rgba[0], 255)
})

test("light still changes a faceless photo", () => {
  const rgba = new Uint8ClampedArray([128, 128, 128, 255])
  const source = { width: 1, height: 1, rgba }
  const recipe = emptyRecipe()
  recipe.light.exposure = 50
  const out = renderCpu(source, [], recipe)
  assert.notEqual(out.rgba[0], 128)
})
