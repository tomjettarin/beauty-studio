import { luma, type Rgb } from "./skin"
import type { Crop, Finish } from "./types"

export type { Finish }

export type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function identityFinish(): Finish {
  return { hue: 0, clarity: 0, sharpen: 0, vignette: 0, grain: 0, mono: 0 }
}

export function hueShift(pixel: Rgb, hue: number): Rgb {
  if (hue === 0) return pixel
  const rad = (hue / 50) * (Math.PI / 6)
  const y = luma(pixel)
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dr = pixel.r - y
  const db = pixel.b - y
  return {
    r: clamp01(y + dr * cos - db * sin),
    g: clamp01(y),
    b: clamp01(y + dr * sin + db * cos),
  }
}

export function idCrop(width: number, height: number, ratioW: number, ratioH: number): Crop {
  const target = ratioW / ratioH
  const image = width / height
  if (image > target) {
    const w = target / image
    return { x: (1 - w) / 2, y: 0, w, h: 1 }
  }
  const h = image / target
  return { x: 0, y: (1 - h) / 2, w: 1, h }
}

export function applyFinish(image: Bitmap, finish: Finish): Bitmap {
  if (
    finish.hue === 0 &&
    finish.clarity === 0 &&
    finish.sharpen === 0 &&
    finish.vignette === 0 &&
    finish.grain === 0 &&
    finish.mono === 0
  ) {
    return image
  }
  const rgba = new Uint8ClampedArray(image.rgba)
  const blur = finish.clarity === 0 && finish.sharpen === 0 ? null : box(rgba, image.width, image.height)
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const at = (y * image.width + x) * 4
      let r = rgba[at] / 255
      let g = rgba[at + 1] / 255
      let b = rgba[at + 2] / 255
      if (finish.mono !== 0) {
        const yLuma = luma({ r, g, b })
        const t = finish.mono / 100
        r += (yLuma - r) * t
        g += (yLuma - g) * t
        b += (yLuma - b) * t
      }
      if (finish.hue !== 0) {
        const shifted = hueShift({ r, g, b }, finish.hue)
        r = shifted.r
        g = shifted.g
        b = shifted.b
      }
      if (blur) {
        const base = blur[at] / 255
        const lift = (r - base) * ((finish.clarity / 100) * 0.85 + (finish.sharpen / 100) * 0.45)
        r = clamp01(r + lift)
        g = clamp01(g + (g - blur[at + 1] / 255) * ((finish.clarity / 100) * 0.85 + (finish.sharpen / 100) * 0.45))
        b = clamp01(b + (b - blur[at + 2] / 255) * ((finish.clarity / 100) * 0.85 + (finish.sharpen / 100) * 0.45))
      }
      if (finish.vignette !== 0) {
        const nx = (x + 0.5) / image.width - 0.5
        const ny = (y + 0.5) / image.height - 0.5
        const distance = Math.hypot(nx, ny) / Math.hypot(0.5, 0.5)
        const fall = Math.min(1, Math.max(0, (distance - 0.4) / 0.6))
        const factor = 1 - (finish.vignette / 100) * fall * 0.65
        r *= factor
        g *= factor
        b *= factor
      }
      if (finish.grain !== 0) {
        const delta = grainUnit(x, y) * (finish.grain / 100) * 0.08
        r = clamp01(r + delta)
        g = clamp01(g + delta)
        b = clamp01(b + delta)
      }
      rgba[at] = Math.round(clamp01(r) * 255)
      rgba[at + 1] = Math.round(clamp01(g) * 255)
      rgba[at + 2] = Math.round(clamp01(b) * 255)
    }
  }
  return { width: image.width, height: image.height, rgba }
}

export const FILTERS = [
  { id: "plain", label: "ปกติ", finish: identityFinish() },
  { id: "film", label: "ฟิล์ม", finish: { ...identityFinish(), hue: -8, vignette: 28, grain: 18 } },
  { id: "mono", label: "ขาวดำ", finish: { ...identityFinish(), mono: 100 } },
  { id: "vivid", label: "สด", finish: { ...identityFinish(), clarity: 45 } },
] as const

function grainUnit(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return (n - Math.floor(n)) * 2 - 1
}

function box(rgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0
      let g = 0
      let b = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = Math.min(width - 1, Math.max(0, x + dx))
          const py = Math.min(height - 1, Math.max(0, y + dy))
          const at = (py * width + px) * 4
          r += rgba[at]
          g += rgba[at + 1]
          b += rgba[at + 2]
          count += 1
        }
      }
      const at = (y * width + x) * 4
      out[at] = r / count
      out[at + 1] = g / count
      out[at + 2] = b / count
      out[at + 3] = rgba[at + 3]
    }
  }
  return out
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}
