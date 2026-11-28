import { prepareRaster, renderCpu, type RasterSlot } from "./composite"
import { drawGrade } from "./grade-gl"
import { fillFacesIfEmpty } from "./recipe"
import { FACE_OVAL } from "./topology"
import { emptyRecipe } from "./types"

export function probe(): { mean: number; max: number } {
  const size = 32
  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (y * size + x) * 4
      const skin = x > 6 && x < 26 && y > 4 && y < 28
      rgba[at] = skin ? 180 + (x % 5) * 8 : 40
      rgba[at + 1] = skin ? 130 + (y % 3) * 6 : 80
      rgba[at + 2] = skin ? 100 : 160
      rgba[at + 3] = 255
    }
  }
  const points = Array.from({ length: 478 }, () => ({ x: size / 2, y: size / 2 }))
  const center = size / 2
  const radius = size * 0.36
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: center + Math.cos(angle) * radius, y: center + Math.sin(angle) * radius }
  })
  points[33] = { x: center - radius * 0.35, y: center }
  points[263] = { x: center + radius * 0.35, y: center }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].skin.smooth = 100
  const image = { width: size, height: size, rgba }
  const faces = [{ points, adjust: recipe.faces[0], score: 1, person: null }]
  const slot: RasterSlot = { current: null }
  prepareRaster(image, faces, recipe, null, null, slot, true)
  const cpu = renderCpu(image, faces, recipe, null, null, slot)
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const gl = canvas.getContext("webgl2")
  if (!gl || !slot.current) return { mean: 999, max: 999 }
  if (!drawGrade(gl, slot.current, recipe, size, size)) return { mean: 998, max: 998 }
  const pixels = new Uint8Array(size * size * 4)
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  let sum = 0
  let max = 0
  let count = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gpu = ((size - 1 - y) * size + x) * 4
      const from = (y * size + x) * 4
      for (let channel = 0; channel < 3; channel++) {
        const delta = Math.abs((pixels[gpu + channel] ?? 0) - (cpu.rgba[from + channel] ?? 0))
        sum += delta
        if (delta > max) max = delta
        count += 1
      }
    }
  }
  return { mean: sum / count, max }
}
