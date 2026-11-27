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

export function paintBorder(image: Bitmap, id: string | null): Bitmap {
  if (!id || !BORDERS.some((item) => item.id === id)) return image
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
