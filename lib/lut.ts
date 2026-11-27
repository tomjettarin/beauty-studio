type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export type Lut = { size: number; data: Float32Array }

const IDENTITY = `LUT_3D_SIZE 2
0 0 0
1 0 0
0 1 0
1 1 0
0 0 1
1 0 1
0 1 1
1 1 1
`

export function parseCube(text: string): Lut | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#") && !line.startsWith("TITLE") && !line.startsWith("DOMAIN"))
  const header = lines.find((line) => line.startsWith("LUT_3D_SIZE"))
  if (!header) return null
  const size = Number(header.split(/\s+/)[1])
  if (!Number.isInteger(size) || size < 2 || size > 17) return null
  const rows = lines.filter((line) => /^\d/.test(line) || line.startsWith("-"))
  if (rows.length < size * size * size) return null
  const data = new Float32Array(size * size * size * 3)
  for (let i = 0; i < size * size * size; i++) {
    const [r, g, b] = rows[i].split(/\s+/).map(Number)
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null
    data[i * 3] = r
    data[i * 3 + 1] = g
    data[i * 3 + 2] = b
  }
  return { size, data }
}

export function applyLut(image: Bitmap, lut: Lut): Bitmap {
  const rgba = new Uint8ClampedArray(image.rgba)
  const max = lut.size - 1
  for (let i = 0; i < image.width * image.height; i++) {
    const at = i * 4
    const r = (rgba[at] / 255) * max
    const g = (rgba[at + 1] / 255) * max
    const b = (rgba[at + 2] / 255) * max
    const r0 = Math.min(max - 1, Math.floor(r))
    const g0 = Math.min(max - 1, Math.floor(g))
    const b0 = Math.min(max - 1, Math.floor(b))
    const tr = r - r0
    const tg = g - g0
    const tb = b - b0
    const sample = (rr: number, gg: number, bb: number) => {
      const index = (bb * lut.size * lut.size + gg * lut.size + rr) * 3
      return [lut.data[index], lut.data[index + 1], lut.data[index + 2]]
    }
    let red = 0
    let green = 0
    let blue = 0
    for (const [br, wr] of [[0, 1 - tr], [1, tr]] as const) {
      for (const [bg, wg] of [[0, 1 - tg], [1, tg]] as const) {
        for (const [bb, wb] of [[0, 1 - tb], [1, tb]] as const) {
          const color = sample(r0 + br, g0 + bg, b0 + bb)
          const weight = wr * wg * wb
          red += color[0] * weight
          green += color[1] * weight
          blue += color[2] * weight
        }
      }
    }
    rgba[at] = Math.round(Math.min(1, Math.max(0, red)) * 255)
    rgba[at + 1] = Math.round(Math.min(1, Math.max(0, green)) * 255)
    rgba[at + 2] = Math.round(Math.min(1, Math.max(0, blue)) * 255)
  }
  return { width: image.width, height: image.height, rgba }
}

function cubeFrom(map: (r: number, g: number, b: number) => [number, number, number]): string {
  const lines = ["LUT_3D_SIZE 2"]
  for (let b = 0; b < 2; b++) {
    for (let g = 0; g < 2; g++) {
      for (let r = 0; r < 2; r++) {
        const [nr, ng, nb] = map(r, g, b)
        lines.push(`${nr.toFixed(4)} ${ng.toFixed(4)} ${nb.toFixed(4)}`)
      }
    }
  }
  return lines.join("\n")
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

export const LUTS: { id: string; label: string; cube: string }[] = [
  { id: "plain", label: "ปกติ", cube: IDENTITY.trim() },
  { id: "warm", label: "อุ่น", cube: cubeFrom((r, g, b) => [clamp(r + 0.08), g, clamp(b - 0.06)]) },
  { id: "cool", label: "เย็น", cube: cubeFrom((r, g, b) => [clamp(r - 0.05), g, clamp(b + 0.08)]) },
  { id: "fade", label: "เฟด", cube: cubeFrom((r, g, b) => [r * 0.8 + 0.12, g * 0.8 + 0.12, b * 0.8 + 0.12]) },
  { id: "drama", label: "ดราม่า", cube: cubeFrom((r, g, b) => [clamp((r - 0.5) * 1.35 + 0.5), clamp((g - 0.5) * 1.2 + 0.5), clamp((b - 0.5) * 1.35 + 0.5)]) },
  { id: "matte", label: "ด้าน", cube: cubeFrom((r, g, b) => [r * 0.85 + 0.08, g * 0.88 + 0.06, b * 0.9 + 0.04]) },
  { id: "teal", label: "ทีล", cube: cubeFrom((r, g, b) => [clamp(r * 1.05), clamp(g * 0.95 + b * 0.08), clamp(b * 1.08)]) },
  { id: "rose", label: "กุหลาบ", cube: cubeFrom((r, g, b) => [clamp(r * 1.08 + 0.04), clamp(g * 0.94), clamp(b * 0.96 + 0.03)]) },
  { id: "portrait", label: "พอร์ตเทรต", cube: cubeFrom((r, g, b) => [clamp(r * 1.04 + 0.02), clamp(g * 0.98 + 0.02), clamp(b * 0.94)]) },
  { id: "night", label: "กลางคืน", cube: cubeFrom((r, g, b) => [r * 0.7, g * 0.75, clamp(b * 0.9 + 0.05)]) },
  { id: "bleach", label: "ซีด", cube: cubeFrom((r, g, b) => [clamp(r * 0.6 + 0.35), clamp(g * 0.6 + 0.35), clamp(b * 0.6 + 0.35)]) },
  { id: "vivid", label: "จัด", cube: cubeFrom((r, g, b) => [clamp((r - 0.5) * 1.25 + 0.5), clamp((g - 0.5) * 1.25 + 0.5), clamp((b - 0.5) * 1.25 + 0.5)]) },
]

export function lutById(id: string): Lut | null {
  const found = LUTS.find((item) => item.id === id)
  return found ? parseCube(found.cube) : null
}
