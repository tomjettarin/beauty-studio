import { identityFaceAdjust, STUDIO_LIMITS, type FaceAdjust, type Recipe } from "./types"

export type History = { past: Recipe[]; present: Recipe; future: Recipe[] }
export type Preset = { name: string; recipe: Recipe }

function cappedFaceCount(count: number): number {
  if (!Number.isFinite(count)) return 0
  return Math.min(STUDIO_LIMITS.maxFaces, Math.max(0, Math.floor(count)))
}

export function fillFacesIfEmpty(recipe: Recipe, count: number): Recipe {
  if (recipe.faces.length > 0 || count <= 0) return recipe
  return { ...recipe, faces: Array.from({ length: cappedFaceCount(count) }, () => identityFaceAdjust()) }
}

export function resetFaces(recipe: Recipe, count: number): Recipe {
  return { ...recipe, faces: Array.from({ length: cappedFaceCount(count) }, () => identityFaceAdjust()) }
}

export function writeFace(recipe: Recipe, target: number | "all", face: FaceAdjust): Recipe {
  return {
    ...recipe,
    faces: recipe.faces.map((current, index) => {
      if (target !== "all" && target !== index) return current
      return structuredClone(face)
    }),
  }
}

export function commit(history: History, next: Recipe): History {
  const past = [...history.past, history.present]
  while (past.length > STUDIO_LIMITS.maxHistory) past.shift()
  return { past, present: next, future: [] }
}

export function undo(history: History): History {
  if (history.past.length === 0) return history
  const present = history.past[history.past.length - 1]
  return {
    past: history.past.slice(0, -1),
    present,
    future: [history.present, ...history.future],
  }
}

export function redo(history: History): History {
  if (history.future.length === 0) return history
  const [present, ...future] = history.future
  return { past: [...history.past, history.present], present, future }
}

export function upsertPreset(presets: Preset[], name: string, recipe: Recipe): Preset[] {
  if (name.length === 0 || name.length > STUDIO_LIMITS.maxPresetName) return presets
  const index = presets.findIndex((preset) => preset.name === name)
  if (index >= 0) {
    const next = presets.slice()
    next[index] = { name, recipe }
    return next
  }
  if (presets.length >= STUDIO_LIMITS.maxPresets) return presets
  return [...presets, { name, recipe }]
}

function sameFace(a: FaceAdjust, b: FaceAdjust): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function applyStoredPreset(faceCount: number, preset: Recipe): { recipe: Recipe; notice: string | null } {
  const stored = preset.faces
  if (stored.length > 0 && stored.length === faceCount && stored.some((face) => !sameFace(face, stored[0]))) {
    return { recipe: { ...preset, faces: stored.map((face) => structuredClone(face)) }, notice: null }
  }
  const source = stored[0] ?? identityFaceAdjust()
  const notice =
    stored.length > 1 && stored.some((face) => !sameFace(face, stored[0])) && stored.length !== faceCount
      ? "ลุคนี้จำหน้าไว้คนละจำนวน ใช้ค่าหน้าแรกกับทุกหน้า"
      : null
  return {
    recipe: {
      ...preset,
      faces: Array.from({ length: faceCount }, () => structuredClone(source)),
    },
    notice,
  }
}
