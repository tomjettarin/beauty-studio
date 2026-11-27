type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export type CollageLayout = "2" | "3" | "4" | "6"

export function collage(images: Bitmap[], layout: CollageLayout): Bitmap {
  const count = layout === "2" ? 2 : layout === "3" ? 3 : layout === "4" ? 4 : 6
  const cols = layout === "2" || layout === "3" ? count : layout === "4" ? 2 : 3
  const rows = count / cols
  const cell = 320
  const width = cols * cell
  const height = rows * cell
  const rgba = new Uint8ClampedArray(width * height * 4)
  rgba.fill(255)
  images.slice(0, count).forEach((image, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    blitCover(rgba, width, image, col * cell, row * cell, cell, cell)
  })
  return { width, height, rgba }
}

export function idSheet(image: Bitmap, cols: number, rows: number): Bitmap {
  const cellW = image.width
  const cellH = image.height
  const width = cellW * cols
  const height = cellH * rows
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) blit(rgba, width, image, col * cellW, row * cellH)
  }
  return { width, height, rgba }
}

function blit(target: Uint8ClampedArray, width: number, image: Bitmap, originX: number, originY: number) {
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const from = (y * image.width + x) * 4
      const to = ((originY + y) * width + originX + x) * 4
      target.set(image.rgba.subarray(from, from + 4), to)
    }
  }
}

function blitCover(target: Uint8ClampedArray, width: number, image: Bitmap, originX: number, originY: number, cellW: number, cellH: number) {
  const scale = Math.max(cellW / image.width, cellH / image.height)
  const drawnW = image.width * scale
  const drawnH = image.height * scale
  const cropX = (drawnW - cellW) / 2 / scale
  const cropY = (drawnH - cellH) / 2 / scale
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      const sx = Math.min(image.width - 1, Math.max(0, Math.floor(cropX + x / scale)))
      const sy = Math.min(image.height - 1, Math.max(0, Math.floor(cropY + y / scale)))
      const from = (sy * image.width + sx) * 4
      const to = ((originY + y) * width + originX + x) * 4
      target.set(image.rgba.subarray(from, from + 4), to)
    }
  }
}
