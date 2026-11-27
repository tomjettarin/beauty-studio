import { writeFace } from "./recipe"
import { identityFaceAdjust, type FaceAdjust, type Recipe } from "./types"

export type LookId = "off" | "natural" | "studio" | "glam"

function paint(face: FaceAdjust, look: LookId): FaceAdjust {
  if (look === "off") return identityFaceAdjust()
  if (look === "natural") {
    return {
      ...face,
      skin: { smooth: 28, texture: 80, even: 18 },
      shape: { ...face.shape, eye: 6 },
      makeup: { ...face.makeup, teeth: 20 },
    }
  }
  if (look === "studio") {
    return {
      ...face,
      skin: { smooth: 48, texture: 70, even: 30 },
      shape: { ...face.shape, eye: 12, jaw: 10 },
      makeup: { ...face.makeup, teeth: 40, eyeBright: 25 },
    }
  }
  return {
    ...face,
    skin: { smooth: 70, texture: 55, even: 40 },
    shape: { ...face.shape, eye: 22, jaw: 18, cheek: 14 },
    makeup: {
      ...face.makeup,
      lip: { ...face.makeup.lip, amount: 55 },
      blush: { ...face.makeup.blush, amount: 30 },
      teeth: 55,
      eyeBright: 35,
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
    return { ...next, light: { ...next.light, exposure: 0 }, backgroundBlur: 0 }
  }
  if (look === "natural") return { ...next, light: { ...next.light, exposure: 4 } }
  if (look === "studio") return { ...next, light: { ...next.light, exposure: 8 }, backgroundBlur: 12 }
  return { ...next, light: { ...next.light, exposure: 8 } }
}
