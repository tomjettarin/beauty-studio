import { luma, type Rgb } from "./skin"
import type { FaceAdjust } from "./types"

type Masks = { lip: number; blush: number; shadow: number; teeth: number; eye: number; brow: number; liner: number }

export function applyMakeupPixel(src: Rgb, makeup: FaceAdjust["makeup"], masks: Masks, high: Rgb): Rgb {
  let out = src
  out = paint(out, makeup.lip.hex, makeup.lip.amount, masks.lip)
  out = paint(out, makeup.blush.hex, makeup.blush.amount, masks.blush)
  out = paint(out, makeup.shadow.hex, makeup.shadow.amount, masks.shadow)
  out = whiten(out, makeup.teeth, masks.teeth)
  out = brightenEye(out, makeup.eyeBright, masks.eye)
  out = paint(out, "#1A1A1A", makeup.liner * 0.7, masks.liner)
  out = brows(out, high, makeup.brow, masks.brow)
  return out
}

function paint(src: Rgb, hex: string, amount: number, mask: number): Rgb {
  const a = Math.min(1, (amount / 100) * (mask / 255))
  if (a <= 0) return src
  const ink = hexRgb(hex)
  const target = {
    r: ink.r * 0.7 + src.r * 0.3,
    g: ink.g * 0.7 + src.g * 0.3,
    b: ink.b * 0.7 + src.b * 0.3,
  }
  return {
    r: src.r * (1 - a) + target.r * a,
    g: src.g * (1 - a) + target.g * a,
    b: src.b * (1 - a) + target.b * a,
  }
}

function whiten(src: Rgb, amount: number, mask: number): Rgb {
  const t = (amount / 100) * (mask / 255)
  if (t <= 0) return src
  const y = luma(src) * (1 + 0.12 * t)
  return {
    r: y + (src.r - luma(src)) * (1 - t),
    g: y + (src.g - luma(src)) * (1 - t),
    b: y + (src.b - luma(src)) * (1 - t),
  }
}

function brightenEye(src: Rgb, amount: number, mask: number): Rgb {
  const k = 1 + 0.15 * (amount / 100) * (mask / 255)
  if (k === 1) return src
  const y = luma(src)
  return { r: y + (src.r - y) * k, g: y + (src.g - y) * k, b: y + (src.b - y) * k }
}

function brows(src: Rgb, high: Rgb, amount: number, mask: number): Rgb {
  const t = (amount / 100) * (mask / 255)
  if (t <= 0) return src
  const boosted = { r: high.r * (1 + 0.4 * t), g: high.g * (1 + 0.4 * t), b: high.b * (1 + 0.4 * t) }
  return { r: src.r - high.r + boosted.r, g: src.g - high.g + boosted.g, b: src.b - high.b + boosted.b }
}

function hexRgb(hex: string): Rgb {
  const value = hex.replace("#", "")
  return {
    r: parseInt(value.slice(0, 2), 16) / 255,
    g: parseInt(value.slice(2, 4), 16) / 255,
    b: parseInt(value.slice(4, 6), 16) / 255,
  }
}
