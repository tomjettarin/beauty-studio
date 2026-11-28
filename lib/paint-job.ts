import type { Point } from "./topology"
import type { FaceAdjust, Recipe } from "./types"

export type PaintFace = {
  points: Point[]
  score: number
  person: Uint8Array | null
  adjust: FaceAdjust
}

export type PaintJob = {
  id: number
  width: number
  height: number
  rgba: Uint8ClampedArray
  faces: PaintFace[]
  recipe: Recipe
  hair: Uint8Array | null
  skin: Uint8Array | null
}

export type PaintReply = {
  id: number
  width: number
  height: number
  rgba: Uint8ClampedArray
}
