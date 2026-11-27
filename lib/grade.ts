import { luma, type Rgb } from "./skin"
import type { Recipe } from "./types"

export function gradePixel(pixel: Rgb, light: Recipe["light"]): Rgb {
  const exposure = Math.pow(2, (light.exposure / 50) * 0.5)
  let r = pixel.r * exposure
  let g = pixel.g * exposure
  let b = pixel.b * exposure
  const contrast = 1 + (light.contrast / 50) * 0.25
  r = (r - 0.5) * contrast + 0.5
  g = (g - 0.5) * contrast + 0.5
  b = (b - 0.5) * contrast + 0.5
  const warmth = (light.warmth / 50) * 0.06
  r *= 1 + warmth
  b *= 1 - warmth
  const y = luma({ r, g, b })
  const saturation = 1 + (light.saturation / 50) * 0.25
  return clamp({
    r: y + (r - y) * saturation,
    g: y + (g - y) * saturation,
    b: y + (b - y) * saturation,
  })
}

function clamp(pixel: Rgb): Rgb {
  return {
    r: Math.min(1, Math.max(0, pixel.r)),
    g: Math.min(1, Math.max(0, pixel.g)),
    b: Math.min(1, Math.max(0, pixel.b)),
  }
}
