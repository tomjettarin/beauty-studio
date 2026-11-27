export type Spot = { x: number; y: number; radius: number }

type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function healImage(image: Bitmap, spots: Spot[]): Bitmap {
  if (spots.length === 0) return image
  const rgba = new Uint8ClampedArray(image.rgba)
  const short = Math.min(image.width, image.height)
  for (const spot of spots) {
    const cx = spot.x * image.width
    const cy = spot.y * image.height
    const radius = Math.max(1, spot.radius * short)
    let red = 0
    let green = 0
    let blue = 0
    let count = 0
    for (let step = 0; step < 16; step++) {
      const angle = (step / 16) * Math.PI * 2
      const x = Math.round(cx + Math.cos(angle) * radius * 1.75)
      const y = Math.round(cy + Math.sin(angle) * radius * 1.75)
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue
      const at = (y * image.width + x) * 4
      red += image.rgba[at]
      green += image.rgba[at + 1]
      blue += image.rgba[at + 2]
      count += 1
    }
    if (count === 0) continue
    red /= count
    green /= count
    blue /= count
    const x0 = Math.max(0, Math.floor(cx - radius))
    const x1 = Math.min(image.width - 1, Math.ceil(cx + radius))
    const y0 = Math.max(0, Math.floor(cy - radius))
    const y1 = Math.min(image.height - 1, Math.ceil(cy + radius))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        if (distance > radius) continue
        const mix = (1 - distance / radius) ** 2
        const at = (y * image.width + x) * 4
        rgba[at] = Math.round(rgba[at] * (1 - mix) + red * mix)
        rgba[at + 1] = Math.round(rgba[at + 1] * (1 - mix) + green * mix)
        rgba[at + 2] = Math.round(rgba[at + 2] * (1 - mix) + blue * mix)
      }
    }
  }
  return { width: image.width, height: image.height, rgba }
}
