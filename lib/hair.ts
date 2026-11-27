type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export const HAIR_PRESETS = [
  { id: "brown", label: "น้ำตาล", hex: "#6b3a22" },
  { id: "ash", label: "แอช", hex: "#7e909c" },
  { id: "blonde", label: "บลอนด์", hex: "#e0c07a" },
  { id: "burgundy", label: "เบอร์กันดี", hex: "#7a2e3a" },
  { id: "black", label: "ดำ", hex: "#2a2422" },
] as const

export function recolorHair(image: Bitmap, hair: Uint8Array | null, hex: string, amount: number): Bitmap {
  if (!hair || amount <= 0 || hair.length !== image.width * image.height) return image
  const target = hexBytes(hex)
  const rgba = new Uint8ClampedArray(image.rgba)
  const gain = amount / 100
  const soft = featherHair(hair, image.width, image.height)
  for (let i = 0; i < soft.length; i++) {
    const cover = (soft[i] / 255) * gain
    if (cover < 0.04) continue
    const at = i * 4
    const next = recolorPixel(rgba[at], rgba[at + 1], rgba[at + 2], target, cover)
    rgba[at] = next[0]
    rgba[at + 1] = next[1]
    rgba[at + 2] = next[2]
  }
  return { width: image.width, height: image.height, rgba }
}

function featherHair(hair: Uint8Array, width: number, height: number): Uint8Array {
  const next = new Uint8Array(hair)
  const empty = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height || hair[y * width + x] === 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      if (hair[index] === 0) continue
      const rim = empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1)
      const soft = rim || empty(x - 2, y) || empty(x + 2, y) || empty(x, y - 2) || empty(x, y + 2)
      if (rim) next[index] = Math.round(hair[index] * 0.45)
      else if (soft) next[index] = Math.round(hair[index] * 0.75)
    }
  }
  return next
}

function recolorPixel(red: number, green: number, blue: number, target: { r: number; g: number; b: number }, cover: number): [number, number, number] {
  const y = luma(red, green, blue)
  const ty = luma(target.r, target.g, target.b)
  const bias = 1 + (ty / 140 - 1) * 0.4 * cover
  const nextY = Math.min(242, Math.max(6, y * bias))
  const cr = target.r - ty
  const cg = target.g - ty
  const cb = target.b - ty
  const mag = Math.hypot(cr, cg, cb) || 1
  const cap = 42 + nextY * 0.22
  const scale = Math.min(1, cap / mag)
  const keep = 0.1
  return [
    clamp(nextY + cr * scale * (1 - keep) * cover + (red - y) * keep + (red - nextY) * (1 - cover)),
    clamp(nextY + cg * scale * (1 - keep) * cover + (green - y) * keep + (green - nextY) * (1 - cover)),
    clamp(nextY + cb * scale * (1 - keep) * cover + (blue - y) * keep + (blue - nextY) * (1 - cover)),
  ]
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

function clamp(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)))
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
