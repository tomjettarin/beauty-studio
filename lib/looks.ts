import { writeFace } from "./recipe"
import { identityFaceAdjust, type FaceAdjust, type Recipe } from "./types"

export type LookId = "off" | "natural" | "studio" | "glam"

function paint(face: FaceAdjust, look: LookId): FaceAdjust {
  if (look === "off") return identityFaceAdjust()
  if (look === "natural") {
    return {
      ...face,
      skin: { smooth: 46, texture: 68, even: 34, whiten: 16 },
      shape: { ...face.shape, eye: 14 },
      makeup: {
        ...face.makeup,
        lip: { ...face.makeup.lip, amount: 28 },
        blush: { ...face.makeup.blush, amount: 24 },
        teeth: 36,
      },
    }
  }
  if (look === "studio") {
    return {
      ...face,
      skin: { smooth: 72, texture: 48, even: 52, whiten: 28 },
      shape: { ...face.shape, eye: 24, jaw: 20, cheek: 14 },
      makeup: {
        ...face.makeup,
        lip: { ...face.makeup.lip, amount: 46 },
        blush: { ...face.makeup.blush, amount: 36 },
        teeth: 58,
        eyeBright: 45,
      },
    }
  }
  return {
    ...face,
    skin: { smooth: 90, texture: 32, even: 68, whiten: 0 },
    shape: { ...face.shape, eye: 38, jaw: 32, cheek: 26 },
    makeup: {
      ...face.makeup,
      lip: { ...face.makeup.lip, amount: 82 },
      blush: { ...face.makeup.blush, amount: 64 },
      teeth: 80,
      eyeBright: 60,
    },
  }
}

export function applyLook(recipe: Recipe, look: LookId, target: number | "all"): Recipe {
  const indexes = target === "all" ? recipe.faces.map((_, index) => index) : [target]
  let next = recipe
  for (const index of indexes) {
    if (!next.faces[index]) continue
    next = writeFace(next, index, paint(next.faces[index], look))
  }
  if (look === "off") {
    return { ...next, light: { ...next.light, exposure: 0, saturation: 0, warmth: 0 }, backgroundBlur: 0 }
  }
  if (look === "natural") return { ...next, light: { ...next.light, exposure: 14, saturation: 12, warmth: 0 }, backgroundBlur: 0 }
  if (look === "studio") return { ...next, light: { ...next.light, exposure: 20, saturation: 18, warmth: 8 }, backgroundBlur: 30 }
  return { ...next, light: { ...next.light, exposure: 22, saturation: 28, warmth: 14 }, backgroundBlur: 0 }
}
