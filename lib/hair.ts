type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function recolorHair(image: Bitmap, hair: Uint8Array | null, hex: string, amount: number): Bitmap {
  if (!hair || amount <= 0 || hair.length !== image.width * image.height) return image
  const target = hexBytes(hex)
  const targetLuma = luma(target.r, target.g, target.b)
  const rgba = new Uint8ClampedArray(image.rgba)
  const gain = amount / 100
  for (let i = 0; i < hair.length; i++) {
    const cover = hair[i] / 255
    if (cover < 0.04) continue
    const at = i * 4
    const sourceLuma = luma(rgba[at], rgba[at + 1], rgba[at + 2])
    const scale = targetLuma < 1 ? 0 : sourceLuma / targetLuma
    const mix = cover * gain
    rgba[at] = blend(rgba[at], target.r * scale, mix)
    rgba[at + 1] = blend(rgba[at + 1], target.g * scale, mix)
    rgba[at + 2] = blend(rgba[at + 2], target.b * scale, mix)
  }
  return { width: image.width, height: image.height, rgba }
}

export function hairMaskFromResult(
  width: number,
  height: number,
  result: {
    confidenceMasks?: { getAsFloat32Array: () => Float32Array; close: () => void }[] | null
    categoryMask?: { getAsUint8Array: () => Uint8Array; close: () => void } | null
  },
): Uint8Array | null {
  const expected = width * height
  const confidence = result.confidenceMasks?.[1]
  if (confidence) {
    const floats = new Float32Array(confidence.getAsFloat32Array())
    confidence.close()
    result.confidenceMasks?.[0]?.close()
    result.categoryMask?.close()
    if (floats.length !== expected) return null
    const out = new Uint8Array(expected)
    for (let i = 0; i < expected; i++) {
      const value = floats[i]
      out[i] = value <= 0 ? 0 : value >= 1 ? 255 : Math.round(value * 255)
    }
    return out
  }
  const mask = result.categoryMask
  if (!mask) return null
  const categories = new Uint8Array(mask.getAsUint8Array())
  mask.close()
  if (categories.length !== expected) return null
  const out = new Uint8Array(expected)
  for (let i = 0; i < expected; i++) out[i] = categories[i] === 1 ? 255 : 0
  return out
}

function blend(source: number, next: number, mix: number): number {
  return Math.round(Math.min(255, Math.max(0, source * (1 - mix) + next * mix)))
}

function luma(red: number, green: number, blue: number): number {
  return red * 0.299 + green * 0.587 + blue * 0.114
}

function hexBytes(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace("#", "")
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  }
}
