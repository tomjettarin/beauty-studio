import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { PREVIEW_STRIDE } from "./export"
import { fillFacesIfEmpty } from "./recipe"
import {
  PRESET_KEY,
  dragField,
  fileDecision,
  framedOriginal,
  personWeights,
  pickedFace,
  readPresets,
  writeAdjust,
} from "./studio"
import { FACE_OVAL } from "./topology"
import { emptyRecipe, identityFaceAdjust } from "./types"

test("a click inside the face oval selects that face and a click outside selects every face", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 40 + Math.cos(angle) * 20, y: 40 + Math.sin(angle) * 20 }
  })
  assert.equal(pickedFace([{ points }], 40, 40), 0)
  assert.equal(pickedFace([{ points }], 2, 2), "all")
})

test("heic is accepted and a raw file is still refused", () => {
  assert.deepEqual(fileDecision({ type: "image/heic", name: "a.heic" }), { ok: true })
  assert.deepEqual(fileDecision({ type: "", name: "a.HEIC" }), { ok: true })
  assert.deepEqual(fileDecision({ type: "", name: "a.heif" }), { ok: true })
  assert.deepEqual(fileDecision({ type: "image/jpeg", name: "a.jpg" }), { ok: true })
  assert.deepEqual(fileDecision({ type: "image/webp", name: "a.webp" }), { ok: true })
  assert.deepEqual(fileDecision({ type: "", name: "a.CR2" }), { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" })
})

test("compare keeps the frame and clears retouch", () => {
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].shape.jaw = 40
  recipe.light.exposure = 12
  recipe.backgroundBlur = 20
  recipe.stickers = [{ id: "s", kind: "heart", anchor: "nose", dx: 0, dy: 0, scale: 40, face: "all" }]
  recipe.texts = [{ id: "t", body: "ก", x: 0, y: 0, size: 20, hex: "#000000" }]
  recipe.frame.flipX = true
  const next = framedOriginal(recipe)
  assert.equal(next.frame.flipX, true)
  assert.equal(next.faces[0].shape.jaw, 0)
  assert.equal(next.faces[0].skin.texture, 100)
  assert.equal(next.light.exposure, 0)
  assert.equal(next.backgroundBlur, 0)
  assert.equal(next.stickers.length, 0)
  assert.equal(next.texts.length, 0)
})

test("a drag preview uses the preview stride", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 1, y: 1 }))
  const field = dragField(11, 5, [{ points, shape: identityFaceAdjust().shape, person: null }])
  assert.equal(field.cols, Math.ceil(11 / PREVIEW_STRIDE))
  assert.equal(field.rows, Math.ceil(5 / PREVIEW_STRIDE))
  assert.equal(PREVIEW_STRIDE, 2)
})

test("writing one slider on face 0 leaves face 1 alone", () => {
  const recipe = fillFacesIfEmpty(emptyRecipe(), 2)
  const next = writeAdjust(recipe, 0, (face) => ({ ...face, shape: { ...face.shape, jaw: 30 } }))
  assert.equal(next.faces[0].shape.jaw, 30)
  assert.equal(next.faces[1].shape.jaw, 0)
})

test("the class under the nose is the person, including class zero", () => {
  const categories = new Uint8Array([1, 1, 0, 0])
  const weights = personWeights(categories, 2, 2, 0, 1)
  assert.equal(weights[2], 255)
  assert.equal(weights[0], 0)
  const flipped = personWeights(new Uint8Array([0, 1, 1, 1]), 2, 2, 1, 0)
  assert.equal(flipped[1], 255)
  assert.equal(flipped[0], 0)
})

test("the studio page offers the spec actions and no outbound app link", () => {
  const source = readFileSync(new URL("../components/shell.tsx", import.meta.url), "utf8")
  assert.doesNotMatch(source, /anchor: "nose"/)
  const openFile = source.slice(source.indexOf("async function openFile"), source.indexOf("async function readFaces"))
  assert.match(openFile, /setCameraError\(false\)/)
  assert.match(openFile, /setPhotoBackdrop\(null\)/)
  assert.match(openFile, /emptyRecipe\(\)/)
  const stage = readFileSync(new URL("../components/stage.tsx", import.meta.url), "utf8")
  const composite = readFileSync(new URL("./composite.ts", import.meta.url), "utf8")
  assert.match(stage, /data-brush-cursor/)
  assert.match(source, /shapeTab && tool !== "pick"/)
  assert.match(source, /useState\(8\)/)
  assert.match(source, /protect: protectBg/)
  assert.doesNotMatch(composite, /data-brush-cursor/)
  assert.ok(source.indexOf("await createSegmenter()") < source.indexOf("await createHairSegmenter()"))
  assert.doesNotMatch(source, /Promise\.all\([\s\S]{0,200}createHairSegmenter/)
  assert.match(source, /กำลังเปิดรูป/)
  assert.match(source, /กำลังหาหน้า/)
  assert.match(source, /onDrop/)
  assert.match(openFile, /bitmapFromFile/)
  assert.match(source, /เปิดรูป/)
  assert.match(source, /เปิดกล้อง/)
  assert.match(source, /เลิกทำ/)
  assert.match(source, /ทำซ้ำ/)
  assert.match(source, /ส่งออก PNG/)
  assert.match(source, /ส่งออก JPEG/)
  assert.match(source, /ถ่ายภาพ/)
  assert.match(source, /บันทึกวิดีโอ/)
  assert.match(source, /MediaRecorder/)
  assert.match(source, /captureStream/)
  assert.equal(source.includes("http://"), false)
  assert.equal(source.includes("https://"), false)
  assert.ok(source.indexOf("await createDetector") < source.indexOf("await createSegmenter"))
  assert.equal(source.includes("Promise.all(["), false)
})

test("presets survive a round trip and a bad payload is empty", () => {
  assert.equal(PRESET_KEY, "studio-presets-v1")
  const recipe = emptyRecipe()
  const raw = JSON.stringify([{ name: "นุ่ม", recipe }])
  assert.equal(readPresets(raw)[0]?.name, "นุ่ม")
  assert.deepEqual(readPresets("nope"), [])
  assert.deepEqual(readPresets(null), [])
})
