import assert from "node:assert/strict"
import test from "node:test"
import { emptyRecipe } from "./types"
import { applyStoredPreset, commit, fillFacesIfEmpty, redo, resetFaces, undo, upsertPreset, type History, type Preset, writeFace } from "./recipe"

test("writing one still face does not change the other", () => {
  const base = fillFacesIfEmpty(emptyRecipe(), 2)
  const changed = writeFace(base, 0, { ...base.faces[0], shape: { ...base.faces[0].shape, jaw: 10 } })
  assert.equal(changed.faces[0].shape.jaw, 10)
  assert.equal(changed.faces[1].shape.jaw, 0)
})

test("history keeps at most 50 undo steps", () => {
  let history: History = { past: [], present: emptyRecipe(), future: [] }
  for (let i = 0; i < 51; i++) {
    history = commit(history, { ...emptyRecipe(), backgroundBlur: i })
  }
  assert.equal(history.past.length, 50)
  assert.equal(history.present.backgroundBlur, 50)
  assert.deepEqual(history.future, [])
})

test("undo and redo walk one recipe step and do nothing at the ends", () => {
  const start: History = { past: [], present: emptyRecipe(), future: [] }
  const edited = commit(start, { ...emptyRecipe(), backgroundBlur: 12 })
  const back = undo(edited)
  assert.equal(back.present.backgroundBlur, 0)
  assert.equal(back.future[0]?.backgroundBlur, 12)
  const forward = redo(back)
  assert.equal(forward.present.backgroundBlur, 12)
  assert.deepEqual(forward.future, [])
  assert.equal(undo(start).present.backgroundBlur, 0)
  assert.deepEqual(redo(forward).future, [])
})

test("writeFace all writes every face from a clone", () => {
  const base = fillFacesIfEmpty(emptyRecipe(), 2)
  const changed = writeFace(base, "all", { ...base.faces[0], shape: { ...base.faces[0].shape, eye: 8 } })
  assert.equal(changed.faces[0].shape.eye, 8)
  assert.equal(changed.faces[1].shape.eye, 8)
  assert.notEqual(changed.faces[0], changed.faces[1])
})

test("fillFacesIfEmpty and resetFaces stop at four faces", () => {
  assert.equal(fillFacesIfEmpty(emptyRecipe(), 6).faces.length, 4)
  assert.equal(fillFacesIfEmpty(emptyRecipe(), 0).faces.length, 0)
  const existing = fillFacesIfEmpty(emptyRecipe(), 2)
  assert.equal(fillFacesIfEmpty(existing, 6).faces.length, 2)
  assert.equal(resetFaces(existing, 9).faces.length, 4)
  assert.equal(resetFaces(existing, -3).faces.length, 0)
})

test("upsertPreset rejects a blank name and a name past 24 characters", () => {
  const presets = [{ name: "เดิม", recipe: emptyRecipe() }]
  assert.equal(upsertPreset(presets, "", emptyRecipe()), presets)
  assert.equal(upsertPreset(presets, "ก".repeat(25), emptyRecipe()), presets)
})

test("upsertPreset overwrites the same name and refuses a 25th preset", () => {
  const replaced = upsertPreset(upsertPreset([], "ธรรมชาติ", emptyRecipe()), "ธรรมชาติ", { ...emptyRecipe(), backgroundBlur: 4 })
  assert.equal(replaced.length, 1)
  assert.equal(replaced[0]?.recipe.backgroundBlur, 4)
  let full: Preset[] = []
  for (let i = 0; i < 24; i++) full = upsertPreset(full, `ลุค${i}`, emptyRecipe())
  assert.equal(full.length, 24)
  assert.equal(upsertPreset(full, "ลุคใหม่", emptyRecipe()).length, 24)
  const overwritten = upsertPreset(full, "ลุค0", { ...emptyRecipe(), backgroundBlur: 9 })
  assert.equal(overwritten.length, 24)
  assert.equal(overwritten[0]?.recipe.backgroundBlur, 9)
})

test("a preset with mismatched differing faces broadcasts the first face", () => {
  const preset = fillFacesIfEmpty(emptyRecipe(), 2)
  preset.faces[0] = { ...preset.faces[0], shape: { ...preset.faces[0].shape, eye: 6 } }
  preset.faces[1] = { ...preset.faces[1], shape: { ...preset.faces[1].shape, eye: 20 } }
  const applied = applyStoredPreset(3, preset)
  assert.equal(applied.notice, "ลุคนี้จำหน้าไว้คนละจำนวน ใช้ค่าหน้าแรกกับทุกหน้า")
  assert.equal(applied.recipe.faces.length, 3)
  assert.ok(applied.recipe.faces.every((face) => face.shape.eye === 6))
})
