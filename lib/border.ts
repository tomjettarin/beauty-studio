type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export const BORDERS = [
  { id: "line", label: "เส้น" },
  { id: "double", label: "เส้นคู่" },
  { id: "white", label: "ขาว" },
  { id: "black", label: "ดำ" },
  { id: "polaroid", label: "โพลารอยด์" },
  { id: "film", label: "ฟิล์ม" },
  { id: "ticket", label: "ตั๋ว" },
  { id: "corners", label: "มุม" },
  { id: "dashed", label: "ประ" },
  { id: "rose", label: "กุหลาบ" },
  { id: "gold", label: "ทอง" },
  { id: "inset", label: "กรอบใน" },
] as const

export type BorderId = (typeof BORDERS)[number]["id"]

export function borderInset(width: number, height: number, id: string | null): { left: number; top: number; right: number; bottom: number } {
  if (id !== "polaroid") return { left: 0, top: 0, right: 0, bottom: 0 }
  const side = Math.max(2, Math.round(Math.min(width, height) * 0.04))
  return { left: side, top: side, right: side, bottom: side * 4 }
}

export function paintBorder(image: Bitmap, id: string | null): Bitmap {
  if (!id || !BORDERS.some((item) => item.id === id)) return image
  if (id === "polaroid") return mountPolaroid(image)
  const border = id as BorderId
  const rgba = new Uint8ClampedArray(image.rgba)
  const width = image.width
  const height = image.height
  const thick = Math.max(2, Math.round(Math.min(width, height) * (border === "polaroid" || border === "film" ? 0.06 : 0.025)))
  const ink = colorFor(border)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!insideBorder(border, x, y, width, height, thick)) continue
      const at = (y * width + x) * 4
      rgba[at] = ink[0]
      rgba[at + 1] = ink[1]
      rgba[at + 2] = ink[2]
    }
  }
  return { width, height, rgba }
}

function mountPolaroid(image: Bitmap): Bitmap {
  const pad = borderInset(image.width, image.height, "polaroid")
  const rgba = new Uint8ClampedArray(image.width * image.height * 4)
  rgba.fill(255)
  const contentW = image.width - pad.left - pad.right
  const contentH = image.height - pad.top - pad.bottom
  for (let y = 0; y < contentH; y++) {
    for (let x = 0; x < contentW; x++) {
      const sx = ((x + 0.5) / contentW) * image.width - 0.5
      const sy = ((y + 0.5) / contentH) * image.height - 0.5
      const color = bilinear(image, sx, sy)
      const at = ((y + pad.top) * image.width + x + pad.left) * 4
      rgba[at] = color[0]
      rgba[at + 1] = color[1]
      rgba[at + 2] = color[2]
      rgba[at + 3] = color[3]
    }
  }
  return { width: image.width, height: image.height, rgba }
}

function bilinear(image: Bitmap, x: number, y: number): [number, number, number, number] {
  const x0 = Math.max(0, Math.min(image.width - 1, Math.floor(x)))
  const y0 = Math.max(0, Math.min(image.height - 1, Math.floor(y)))
  const x1 = Math.max(0, Math.min(image.width - 1, x0 + 1))
  const y1 = Math.max(0, Math.min(image.height - 1, y0 + 1))
  const tx = x <= 0 || x >= image.width - 1 ? 0 : x - Math.floor(x)
  const ty = y <= 0 || y >= image.height - 1 ? 0 : y - Math.floor(y)
  const sample = (px: number, py: number) => {
    const at = (py * image.width + px) * 4
    return [image.rgba[at], image.rgba[at + 1], image.rgba[at + 2], image.rgba[at + 3]]
  }
  const a = sample(x0, y0)
  const b = sample(x1, y0)
  const c = sample(x0, y1)
  const d = sample(x1, y1)
  return [0, 1, 2, 3].map((channel) => Math.round(a[channel] * (1 - tx) * (1 - ty) + b[channel] * tx * (1 - ty) + c[channel] * (1 - tx) * ty + d[channel] * tx * ty)) as [number, number, number, number]
}

function colorFor(id: BorderId): [number, number, number] {
  if (id === "black" || id === "film" || id === "corners") return [20, 24, 32]
  if (id === "rose") return [156, 61, 85]
  if (id === "gold") return [176, 138, 74]
  return [255, 255, 255]
}

function insideBorder(id: BorderId, x: number, y: number, width: number, height: number, thick: number): boolean {
  const edge = x < thick || y < thick || x >= width - thick || y >= height - thick
  if (id === "double") {
    const inner = Math.max(1, Math.round(thick * 0.4))
    const outer = edge
    const second = (x >= thick + inner && x < thick + inner * 2) || (y >= thick + inner && y < thick + inner * 2) || (x < width - thick - inner && x >= width - thick - inner * 2) || (y < height - thick - inner && y >= height - thick - inner * 2)
    return outer || second
  }
  if (id === "polaroid") return y >= height - thick * 3 || x < thick || y < thick || x >= width - thick
  if (id === "corners") {
    const arm = thick * 4
    const nearX = x < arm || x >= width - arm
    const nearY = y < arm || y >= height - arm
    return edge && nearX && nearY
  }
  if (id === "dashed") return edge && (Math.floor(x / thick) + Math.floor(y / thick)) % 2 === 0
  if (id === "inset") {
    const band = x >= thick && x < thick * 2 || y >= thick && y < thick * 2 || x >= width - thick * 2 && x < width - thick || y >= height - thick * 2 && y < height - thick
    return band
  }
  if (id === "ticket") return edge && (y % (thick * 2) > thick / 2 || x % (thick * 2) > thick / 2)
  return edge
}
