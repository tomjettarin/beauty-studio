import type { Rgb } from "./skin"
import {
  CHIN,
  FOREHEAD,
  LEFT_CHEEK,
  LEFT_EYE_OUTER,
  NOSE_TIP,
  RIGHT_CHEEK,
  RIGHT_EYE_OUTER,
  interocular,
  type Point,
} from "./topology"
import { STUDIO_LIMITS, type Recipe, type Sticker, type TextLayer } from "./types"

const ANCHOR: Record<Sticker["anchor"], number> = {
  forehead: FOREHEAD,
  leftCheek: LEFT_CHEEK,
  rightCheek: RIGHT_CHEEK,
  nose: NOSE_TIP,
  chin: CHIN,
}

export function textBox(width: number, height: number, text: TextLayer): { cx: number; cy: number; fontPx: number } {
  const short = Math.min(width, height)
  const size = Math.min(50, Math.max(0, text.size))
  return {
    cx: width / 2 + (text.x / 50) * (width / 2),
    cy: height / 2 + (text.y / 50) * (height / 2),
    fontPx: short * (0.02 + (size / 50) * 0.06),
  }
}

export function stickerPose(points: Point[], sticker: Sticker): { x: number; y: number; size: number; rotation: number } {
  const span = interocular(points)
  const anchor = points[ANCHOR[sticker.anchor]]
  return {
    x: anchor.x + sticker.dx * span,
    y: anchor.y + sticker.dy * span,
    size: span * (0.12 + (sticker.scale / 100) * 0.28),
    rotation: Math.atan2(points[RIGHT_EYE_OUTER].y - points[LEFT_EYE_OUTER].y, points[RIGHT_EYE_OUTER].x - points[LEFT_EYE_OUTER].x),
  }
}

export function compositeBackground(sharp: Rgb, blurred: Rgb, person: number, blurAmount: number): Rgb {
  if (blurAmount <= 0) return sharp
  const t = person / 255
  return {
    r: sharp.r * t + blurred.r * (1 - t),
    g: sharp.g * t + blurred.g * (1 - t),
    b: sharp.b * t + blurred.b * (1 - t),
  }
}

export function blurSigma(width: number, height: number, blurAmount: number): number {
  if (blurAmount <= 0) return 0
  return Math.min(width, height) * 0.04 * (blurAmount / 100)
}

export function clipStickers(stickers: Recipe["stickers"]): Recipe["stickers"] {
  return stickers.slice(0, STUDIO_LIMITS.maxStickers)
}

export function clipTexts(texts: Recipe["texts"]): Recipe["texts"] {
  return texts.slice(0, STUDIO_LIMITS.maxTexts)
}
