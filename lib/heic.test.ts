import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import test from "node:test"
import { decodeHeic, heifHasTransform, orientRgba, startHeif, type HeifApi } from "./heic"
import { readEmbeddedOrientation } from "./ingest"

const require = createRequire(import.meta.url)

test("orientation 6 turns a wide red-blue row into a tall image with red on top", () => {
  const rgba = new Uint8ClampedArray([220, 10, 10, 255, 10, 10, 220, 255])
  const turned = orientRgba(2, 1, rgba, 6)
  assert.deepEqual([turned.width, turned.height], [1, 2])
  assert.ok((turned.rgba[0] ?? 0) > (turned.rgba[2] ?? 0))
  assert.ok((turned.rgba[6] ?? 0) > (turned.rgba[4] ?? 0))
})

test("a real HEIC keeps its colors, its orientation, and its primary image", async () => {
  const api = await heifApi()
  const primary = await decodeHeic(readFileSync(new URL("../fixtures/primary.heic", import.meta.url)), api)
  assert.deepEqual([primary.width, primary.height], [64, 48])
  const left = average(primary, 0, 24, 0, 48)
  const right = average(primary, 40, 64, 0, 48)
  assert.ok(left[0] > left[1] && left[0] > left[2])
  assert.ok(right[2] > right[0] && right[2] > right[1])

  const orientedBytes = readFileSync(new URL("../fixtures/oriented.heic", import.meta.url))
  assert.equal(readEmbeddedOrientation(orientedBytes), 6)
  assert.equal(heifHasTransform(orientedBytes), true)
  const oriented = await decodeHeic(orientedBytes, api)
  assert.deepEqual([oriented.width, oriented.height], [80, 160])
  const top = average(oriented, 0, 80, 0, 40)
  const bottom = average(oriented, 0, 80, 120, 160)
  assert.ok(top[0] > top[2], `top ${top.join(",")}`)
  assert.ok(bottom[2] > bottom[0], `bottom ${bottom.join(",")}`)

  const exifBytes = readFileSync(new URL("../fixtures/exif-only.heic", import.meta.url))
  assert.equal(heifHasTransform(exifBytes), false)
  assert.equal(readEmbeddedOrientation(exifBytes), 6)
  const exif = await decodeHeic(exifBytes, api)
  assert.deepEqual([exif.width, exif.height], [80, 160])
  const exifTop = average(exif, 0, 80, 0, 40)
  const exifBottom = average(exif, 0, 80, 120, 160)
  assert.ok(exifTop[0] > exifTop[2])
  assert.ok(exifBottom[2] > exifBottom[0])

  const multi = await decodeHeic(readFileSync(new URL("../fixtures/multi.heic", import.meta.url)), api)
  assert.deepEqual([multi.width, multi.height], [64, 48])
  const red = average(multi, 0, 64, 0, 48)
  assert.ok(red[0] > 150 && red[1] < 80 && red[2] < 80)
})

test("the HEIC decoder is a separate file and is not imported into the bundle", () => {
  const source = readFileSync(new URL("./heic.ts", import.meta.url), "utf8")
  assert.equal(source.includes("libheif-js"), false)
  assert.equal(source.includes("node:fs"), false)
  assert.match(source, /\/heif\/libheif\.js/)
  assert.match(source, /\/heif\/libheif\.wasm/)
  const open = source.slice(source.indexOf("export async function bitmapFromFile"), source.indexOf("export async function decodeHeic"))
  assert.ok(open.indexOf("createImageBitmap") < open.indexOf("loadBrowserHeif"))
  assert.equal(readFileSync(new URL("../public/heif/libheif.wasm", import.meta.url)).length, 1034305)
  assert.ok(readFileSync(new URL("../public/heif/libheif.js", import.meta.url)).length > 0)
})

function average(image: { width: number; rgba: Uint8ClampedArray }, x0: number, x1: number, y0: number, y1: number): [number, number, number] {
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * image.width + x) * 4
      r += image.rgba[i] ?? 0
      g += image.rgba[i + 1] ?? 0
      b += image.rgba[i + 2] ?? 0
      n += 1
    }
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
}

async function heifApi(): Promise<HeifApi> {
  const factory = require("libheif-js/libheif-wasm/libheif.js") as (options: { wasmBinary: Uint8Array }) => HeifApi
  const wasm = readFileSync(require.resolve("libheif-js/libheif-wasm/libheif.wasm"))
  return startHeif(factory, wasm)
}
