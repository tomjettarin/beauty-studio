import { applyLut, lutById, parseCube } from "./lut"
import { luma, type Rgb } from "./skin"
import type { ColorBands, Crop, Curve, Finish } from "./types"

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

export function cropKeepingFace(width: number, height: number, ratioW: number, ratioH: number, foreheadY: number, chinY: number, pad: number): Crop {
  const crop = idCrop(width, height, ratioW, ratioH)
  const top = Math.max(0, foreheadY - pad) / height
  let y = top < crop.y ? top : crop.y
  if (y < 0) y = 0
  if (y + crop.h > 1) y = Math.max(0, 1 - crop.h)
  const bottom = Math.min(height, chinY + pad) / height
  if (bottom > y + crop.h && top >= y) {
    const lifted = Math.min(y, Math.max(0, bottom - crop.h))
    if (lifted <= top) y = lifted
  }
  return { ...crop, y }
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

export function identityCurve(): Curve {
  return [0, 25, 50, 75, 100]
}

export function applyCurve(value: number, curve: Curve): number {
  const x = Math.min(1, Math.max(0, value)) * 4
  const index = Math.min(3, Math.floor(x))
  const t = x - index
  return (curve[index] / 100) * (1 - t) + (curve[index + 1] / 100) * t
}

export function applyBands(pixel: Rgb, bands: ColorBands): Rgb {
  const max = Math.max(pixel.r, pixel.g, pixel.b)
  const min = Math.min(pixel.r, pixel.g, pixel.b)
  const delta = max - min
  if (delta === 0) return pixel
  let hue = 0
  if (max === pixel.r) hue = ((pixel.g - pixel.b) / delta) % 6
  else if (max === pixel.g) hue = (pixel.b - pixel.r) / delta + 2
  else hue = (pixel.r - pixel.g) / delta + 4
  hue = (hue / 6 + 1) % 1
  const names = ["red", "yellow", "green", "cyan", "blue", "magenta"] as const
  const band = bands[names[Math.round(hue * 6) % 6]]
  if (band.hue === 0 && band.sat === 0 && band.light === 0) return pixel
  let next = pixel
  if (band.sat !== 0) {
    const amount = band.sat / 50
    const mid = (max + min) / 2
    next = {
      r: clamp01(next.r + (next.r - mid) * amount),
      g: clamp01(next.g + (next.g - mid) * amount),
      b: clamp01(next.b + (next.b - mid) * amount),
    }
  }
  if (band.hue !== 0) next = hueShift(next, band.hue)
  if (band.light !== 0) {
    const lift = (band.light / 50) * 0.25
    next = { r: clamp01(next.r + lift), g: clamp01(next.g + lift), b: clamp01(next.b + lift) }
  }
  return next
}

function finishIsPlain(finish: Finish): boolean {
  if (finish.hue !== 0 || finish.clarity !== 0 || finish.sharpen !== 0 || finish.vignette !== 0 || finish.grain !== 0 || finish.mono !== 0) return false
  if (finish.lut || finish.cube) return false
  if (finish.bands && Object.values(finish.bands).some((band) => band.hue !== 0 || band.sat !== 0 || band.light !== 0)) return false
  if (finish.curves && (["r", "g", "b"] as const).some((key) => finish.curves?.[key].some((value, index) => value !== index * 25))) return false
  return true
}

export function applyFinish(image: Bitmap, finish: Finish): Bitmap {
  if (finishIsPlain(finish)) return image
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
      if (finish.curves) {
        r = applyCurve(r, finish.curves.r)
        g = applyCurve(g, finish.curves.g)
        b = applyCurve(b, finish.curves.b)
      }
      if (finish.bands) {
        const banded = applyBands({ r, g, b }, finish.bands)
        r = banded.r
        g = banded.g
        b = banded.b
      }
      rgba[at] = Math.round(clamp01(r) * 255)
      rgba[at + 1] = Math.round(clamp01(g) * 255)
      rgba[at + 2] = Math.round(clamp01(b) * 255)
    }
  }
  let painted: Bitmap = { width: image.width, height: image.height, rgba }
  const lut = finish.lut ? lutById(finish.lut) : finish.cube ? parseCube(finish.cube) : null
  if (lut) painted = applyLut(painted, lut)
  return painted
}

export const FILTERS = [
  { id: "plain", label: "ปกติ", finish: identityFinish() },
  { id: "film", label: "ฟิล์ม", finish: { ...identityFinish(), hue: -8, vignette: 28, grain: 18 } },
  { id: "mono", label: "ขาวดำ", finish: { ...identityFinish(), mono: 100 } },
  { id: "vivid", label: "สด", finish: { ...identityFinish(), clarity: 45 } },
  { id: "warm", label: "อุ่น", finish: { ...identityFinish(), hue: 12 } },
  { id: "cool", label: "เย็น", finish: { ...identityFinish(), hue: -16 } },
  { id: "soft", label: "นุ่ม", finish: { ...identityFinish(), clarity: 20, vignette: 12 } },
  { id: "drama", label: "ดราม่า", finish: { ...identityFinish(), clarity: 70, vignette: 40 } },
  { id: "portrait", label: "พอร์ตเทรต", finish: { ...identityFinish(), hue: 6, clarity: 30 } },
  { id: "vintage", label: "วินเทจ", finish: { ...identityFinish(), hue: -6, grain: 28, vignette: 36 } },
  { id: "fade", label: "เฟด", finish: { ...identityFinish(), mono: 25, grain: 10 } },
  { id: "bleach", label: "ซีด", finish: { ...identityFinish(), mono: 55, clarity: 15 } },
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
