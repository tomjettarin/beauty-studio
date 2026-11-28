import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import test from "node:test"
import { FILTER_ASSETS } from "./filter-assets"
import { FILTER_CATEGORIES, FILTER_LIBRARY, applyFilter, filterById, filtersMatching, pushRecent, readIdList, rememberLut, toggleFavorite } from "./filters"
import { parseCube } from "./lut"

test("the library has at least 100 uniquely named filters in every category", () => {
  assert.ok(FILTER_LIBRARY.length >= 100)
  assert.equal(new Set(FILTER_LIBRARY.map((item) => item.id)).size, FILTER_LIBRARY.length)
  assert.equal(new Set(FILTER_LIBRARY.map((item) => item.name)).size, FILTER_LIBRARY.length)
  for (const [id] of FILTER_CATEGORIES) assert.ok(FILTER_LIBRARY.some((item) => item.category === id), id)
})

test("intensity blends toward the original and zero is a no-op", () => {
  const rgba = new Uint8ClampedArray([140, 130, 120, 255])
  const image = { width: 1, height: 1, rgba }
  const same = applyFilter(image, "gold", 0, null)
  assert.equal(same.rgba[0], 140)
  const full = applyFilter(image, "gold", 100, null)
  const half = applyFilter(image, "gold", 50, null)
  assert.ok(full.rgba[0] > rgba[0])
  assert.ok(half.rgba[0] > rgba[0] && half.rgba[0] < full.rgba[0])
})

test("every filter stays finite and a skin mask holds the original tone", () => {
  const width = 8
  const height = 8
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const t = i / (width * height)
    rgba[i * 4] = 30 + t * 180
    rgba[i * 4 + 1] = 40 + t * 150
    rgba[i * 4 + 2] = 50 + t * 140
    rgba[i * 4 + 3] = 255
  }
  const image = { width, height, rgba }
  const skin = new Uint8Array(width * height)
  skin[0] = 255
  for (const filter of FILTER_LIBRARY) {
    const out = applyFilter(image, filter.id, 100, skin)
    let sum = 0
    for (let i = 0; i < out.rgba.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) {
        const value = out.rgba[i + channel] ?? 0
        assert.ok(Number.isFinite(value) && value >= 0 && value <= 255, filter.id)
        sum += value
      }
    }
    const mean = sum / (width * height * 3)
    assert.ok(mean > 8 && mean < 247, `${filter.id} ${mean}`)
  }
  const portrait = applyFilter(image, "soft-port", 100, skin)
  const skinMove = Math.abs((portrait.rgba[0] ?? 0) - (rgba[0] ?? 0))
  const sceneMove = Math.abs((portrait.rgba[8] ?? 0) - (rgba[8] ?? 0))
  assert.ok(filterById("soft-port")?.protectSkin)
  assert.ok(sceneMove > skinMove)
})

test("favorites, recent, and search round-trip", () => {
  assert.deepEqual(toggleFavorite(["a"], "b"), ["a", "b"])
  assert.deepEqual(toggleFavorite(["a", "b"], "a"), ["b"])
  assert.deepEqual(pushRecent(["a", "b"], "b"), ["b", "a"])
  assert.deepEqual(readIdList(null), [])
  assert.deepEqual(readIdList("[\"gold\"]"), ["gold"])
  assert.deepEqual(readIdList("nope"), [])
  assert.ok(filtersMatching("น้ำนม", null, null, null).some((item) => item.id === "milk"))
  assert.ok(filtersMatching("", "korea", null, null).every((item) => item.category === "korea"))
  assert.deepEqual(filtersMatching("", null, ["gold"], null).map((item) => item.id), ["gold"])
})

test("vendored cubes parse and the license manifest covers every external lut", () => {
  const files = new Set(readdirSync(new URL("../public/luts", import.meta.url)).filter((name) => name.endsWith(".cube")))
  const notices = readFileSync(new URL("../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8")
  assert.match(notices, /CC0/)
  assert.match(notices, /CC-BY-4.0/)
  assert.match(notices, /slay/)
  assert.match(notices, /DAEDAL/)
  for (const asset of FILTER_ASSETS) {
    assert.equal(files.has(asset.file), true, asset.file)
    const text = readFileSync(new URL(`../public/luts/${asset.file}`, import.meta.url), "utf8")
    const lut = parseCube(text)
    assert.ok(lut && lut.size >= 17, asset.file)
    rememberLut(asset.id, lut)
    assert.equal(FILTER_LIBRARY.some((item) => item.lut === asset.id), true)
  }
  const graded = applyFilter({ width: 1, height: 1, rgba: new Uint8ClampedArray([120, 100, 80, 255]) }, "ivory", 100, null)
  assert.ok(graded.rgba[0] !== 120 || graded.rgba[1] !== 100 || graded.rgba[2] !== 80)
  const edge = 1024
  const rgba = new Uint8ClampedArray(edge * edge * 4)
  rgba.fill(140)
  const start = Date.now()
  applyFilter({ width: edge, height: edge, rgba }, "ivory", 100, null)
  assert.ok(Date.now() - start < 800)
})
