import { identityFinish } from "./finish"
import { PREVIEW_STRIDE } from "./preview"
import type { Preset } from "./recipe"
import { acceptMime } from "./ingest"
import { FACE_OVAL, type Point } from "./topology"
import { identityFaceAdjust, type FaceAdjust, type Recipe } from "./types"
import { scaleLiquify, warpField } from "./warp"

export const PRESET_KEY = "studio-presets-v1"

export function fileDecision(file: { type: string; name: string }): { ok: true } | { ok: false; message: string } {
  const name = file.name.toLowerCase()
  if (name.endsWith(".heic") || name.endsWith(".heif") || file.type === "image/heic" || file.type === "image/heif") {
    return { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" }
  }
  return acceptMime(file.type)
}

export function pickedFace(faces: { points: Point[] }[], x: number, y: number): number | "all" {
  for (let index = faces.length - 1; index >= 0; index--) {
    const face = faces[index]
    if (!face) continue
    const polygon = FACE_OVAL.map((point) => face.points[point] ?? { x: 0, y: 0 })
    if (inside(x, y, polygon)) return index
  }
  return "all"
}

export function framedOriginal(recipe: Recipe): Recipe {
  return {
    ...recipe,
    faces: recipe.faces.map(() => identityFaceAdjust()),
    light: { exposure: 0, contrast: 0, warmth: 0, saturation: 0 },
    finish: identityFinish(),
    backgroundBlur: 0,
    backgroundHex: null,
    backgroundClear: false,
    backgroundPhoto: false,
    border: null,
    spots: [],
    liquify: [],
    hair: null,
    stickers: [],
    texts: [],
  }
}

export function dragField(
  width: number,
  height: number,
  faces: { points: Point[]; shape: FaceAdjust["shape"]; person: Uint8Array | null }[],
  strokes: Recipe["liquify"] = [],
): { cols: number; rows: number; data: Float32Array } {
  return warpField(width, height, faces, PREVIEW_STRIDE, scaleLiquify(strokes ?? [], width, height))
}

export function writeAdjust(
  recipe: Recipe,
  target: number | "all",
  edit: (face: FaceAdjust) => FaceAdjust,
): Recipe {
  return {
    ...recipe,
    faces: recipe.faces.map((face, index) => (target === "all" || target === index ? edit(face) : face)),
  }
}

export function personWeights(
  categories: Uint8Array,
  width: number,
  height: number,
  noseX: number,
  noseY: number,
): Uint8Array {
  const x = Math.min(width - 1, Math.max(0, Math.round(noseX)))
  const y = Math.min(height - 1, Math.max(0, Math.round(noseY)))
  const person = categories[y * width + x] ?? 0
  const weights = new Uint8Array(categories.length)
  for (let i = 0; i < categories.length; i++) if (categories[i] === person) weights[i] = 255
  return weights
}

export function scaleMask(mask: Uint8Array, sourceWidth: number, sourceHeight: number, width: number, height: number): Uint8Array {
  if (sourceWidth === width && sourceHeight === height) return mask
  const scaled = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const sy = Math.min(sourceHeight - 1, Math.floor(((y + 0.5) * sourceHeight) / height))
    for (let x = 0; x < width; x++) {
      const sx = Math.min(sourceWidth - 1, Math.floor(((x + 0.5) * sourceWidth) / width))
      scaled[y * width + x] = mask[sy * sourceWidth + sx] ?? 0
    }
  }
  return scaled
}

export function readPresets(raw: string | null): Preset[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isPreset)
  } catch {
    return []
  }
}

function isPreset(value: unknown): value is Preset {
  if (!value || typeof value !== "object") return false
  const preset = value as Preset
  return typeof preset.name === "string" && isRecipe(preset.recipe)
}

function isRecipe(value: unknown): value is Recipe {
  if (!value || typeof value !== "object") return false
  const recipe = value as Recipe
  return Array.isArray(recipe.faces) && recipe.frame !== undefined && recipe.light !== undefined
}

function inside(x: number, y: number, polygon: Point[]): boolean {
  let hit = false
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const current = polygon[index]
    const prior = polygon[previous]
    if (!current || !prior) continue
    const crosses = current.y > y !== prior.y > y
    if (!crosses || prior.y === current.y) continue
    const xAt = ((prior.x - current.x) * (y - current.y)) / (prior.y - current.y) + current.x
    if (x < xAt) hit = !hit
  }
  return hit
}
