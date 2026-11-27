import { SKIN_MID_KEEP_AT_100 } from "./types"

export type Rgb = { r: number; g: number; b: number }

export function applyBands(
  src: Rgb,
  low: Rgb,
  mid: Rgb,
  high: Rgb,
  smooth: number,
  texture: number,
  mask: number,
): Rgb {
  if (mask <= 0 || (smooth === 0 && texture === 100)) return src
  const midKeep = 1 - (smooth / 100) * (1 - SKIN_MID_KEEP_AT_100)
  const highKeep = texture / 100
  const full = add(add(low, scale(mid, midKeep)), scale(high, highKeep))
  return mix(src, full, mask / 255)
}

export function evenChroma(pixel: Rgb, low: Rgb, even: number, mask: number): Rgb {
  const amount = (even / 100) * (mask / 255)
  if (amount <= 0) return pixel
  const y = luma(pixel)
  const lowY = luma(low)
  return {
    r: y + (pixel.r - y) * (1 - amount) + (low.r - lowY) * amount,
    g: y + (pixel.g - y) * (1 - amount) + (low.g - lowY) * amount,
    b: y + (pixel.b - y) * (1 - amount) + (low.b - lowY) * amount,
  }
}

export function luma(pixel: Rgb): number {
  return 0.2126 * pixel.r + 0.7152 * pixel.g + 0.0722 * pixel.b
}

function scale(pixel: Rgb, factor: number): Rgb {
  return { r: pixel.r * factor, g: pixel.g * factor, b: pixel.b * factor }
}

function add(a: Rgb, b: Rgb): Rgb {
  return { r: a.r + b.r, g: a.g + b.g, b: a.b + b.b }
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: a.r * (1 - t) + b.r * t,
    g: a.g * (1 - t) + b.g * t,
    b: a.b * (1 - t) + b.b * t,
  }
}
