export type Milli = number

export type AnchorName = "forehead" | "leftCheek" | "rightCheek" | "nose" | "chin"

export type Crop = { x: number; y: number; w: number; h: number }

export type FaceAdjust = {
  skin: { smooth: Milli; texture: Milli; even: Milli; whiten: Milli }
  shape: {
    jaw: Milli
    cheek: Milli
    chin: Milli
    forehead: Milli
    nose: Milli
    eye: Milli
    lip: Milli
  }
  makeup: {
    lip: { hex: string; amount: Milli }
    blush: { hex: string; amount: Milli }
    shadow: { hex: string; amount: Milli }
    liner: Milli
    brow: Milli
    teeth: Milli
    eyeBright: Milli
  }
}

export const STICKER_KINDS = [
  "heart",
  "star",
  "glasses",
  "flower",
  "moon",
  "sun",
  "cloud",
  "spark",
  "diamond",
  "drop",
  "leaf",
  "bolt",
  "ring",
  "bow",
  "crown",
  "music",
  "balloon",
  "camera",
  "lips",
  "cat",
  "ears",
  "blushmark",
  "hearts",
  "sparkles",
  "ribbon",
  "butterfly",
  "cherry",
  "bunny",
  "halo",
  "rose",
  "lipstick",
  "pearl",
  "candy",
  "bear",
  "wing",
  "confetti",
  "tiara",
  "wink",
  "strawberry",
  "clover",
] as const

export type StickerKind = (typeof STICKER_KINDS)[number]

export type Sticker = {
  id: string
  kind: StickerKind
  anchor: AnchorName
  dx: number
  dy: number
  scale: Milli
  turn?: number
  face: number | "all"
}

export type TextLayer = {
  id: string
  body: string
  x: Milli
  y: Milli
  size: Milli
  hex: string
  font?: string
  outline?: boolean
  shadow?: boolean
}

export type Curve = [number, number, number, number, number]

export type BandAdjust = { hue: Milli; sat: Milli; light: Milli }

export type ColorBands = {
  red: BandAdjust
  yellow: BandAdjust
  green: BandAdjust
  cyan: BandAdjust
  blue: BandAdjust
  magenta: BandAdjust
}

export type Finish = {
  hue: Milli
  clarity: Milli
  sharpen: Milli
  vignette: Milli
  grain: Milli
  mono: Milli
  curves?: { r: Curve; g: Curve; b: Curve }
  bands?: ColorBands
  lut?: string | null
  cube?: string | null
}

export type Spot = { x: number; y: number; radius: number; strength?: number }

export type LiquifyStroke = {
  mode: "push" | "shrink" | "expand"
  x: number
  y: number
  radius: number
  dx: number
  dy: number
  power?: number
  protect?: boolean
}

export type HairTint = { hex: string; amount: Milli }

export type Recipe = {
  faces: FaceAdjust[]
  light: { exposure: Milli; contrast: Milli; warmth: Milli; saturation: Milli }
  finish: Finish
  backgroundBlur: Milli
  backgroundHex: string | null
  backgroundClear?: boolean
  backgroundPhoto?: boolean
  border?: string | null
  spots?: Spot[]
  liquify?: LiquifyStroke[]
  hair?: HairTint | null
  stickers: Sticker[]
  texts: TextLayer[]
  frame: { turns: 0 | 1 | 2 | 3; flipX: boolean; crop: Crop | null }
  filter?: { id: string; amount: Milli } | null
}

export const STUDIO_LIMITS = {
  maxFaces: 4,
  previewLongEdge: 1280,
  maxHistory: 50,
  maxStickers: 12,
  maxTexts: 8,
  maxPresets: 24,
  maxPresetName: 24,
  jpegQuality: 0.92,
  liveWidth: 1280,
  liveHeight: 720,
  minLiveFps: 24,
} as const

export const SHAPE_CAP = {
  eye: 0.18,
  jaw: 0.08,
  cheek: 0.07,
  chin: 0.06,
  forehead: 0.05,
  nose: 0.1,
  lip: 0.12,
} as const

export const SKIN_MID_KEEP_AT_100 = 0.15
export const LIP_HEX = "#C45C6A"
export const BLUSH_HEX = "#E39A8D"
export const SHADOW_HEX = "#8E6B86"

export function identityFaceAdjust(): FaceAdjust {
  return {
    skin: { smooth: 0, texture: 100, even: 0, whiten: 0 },
    shape: { jaw: 0, cheek: 0, chin: 0, forehead: 0, nose: 0, eye: 0, lip: 0 },
    makeup: {
      lip: { hex: LIP_HEX, amount: 0 },
      blush: { hex: BLUSH_HEX, amount: 0 },
      shadow: { hex: SHADOW_HEX, amount: 0 },
      liner: 0,
      brow: 0,
      teeth: 0,
      eyeBright: 0,
    },
  }
}

export function emptyRecipe(): Recipe {
  return {
    faces: [],
    light: { exposure: 0, contrast: 0, warmth: 0, saturation: 0 },
    finish: { hue: 0, clarity: 0, sharpen: 0, vignette: 0, grain: 0, mono: 0 },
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
    frame: { turns: 0, flipX: false, crop: null },
    filter: null,
  }
}

export function clampMilli(value: number, kind: "unit" | "bipolar"): number {
  if (kind === "unit") return Math.min(100, Math.max(0, value))
  return Math.min(50, Math.max(-50, value))
}
