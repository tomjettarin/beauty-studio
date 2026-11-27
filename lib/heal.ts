export type Spot = { x: number; y: number; radius: number; strength?: number }

type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function healImage(image: Bitmap, spots: Spot[]): Bitmap {
  if (spots.length === 0) return image
  const width = image.width
  const height = image.height
  const short = Math.min(width, height)
  const hole = new Uint8Array(width * height)
  const strength = new Float32Array(width * height)
  for (const spot of spots) {
    const cx = spot.x * width
    const cy = spot.y * height
    const radius = Math.max(1, spot.radius * short)
    const power = spot.strength === undefined ? 1 : Math.min(1, Math.max(0, spot.strength))
    const reach = Math.ceil(radius)
    for (let y = Math.max(0, Math.floor(cy - reach)); y <= Math.min(height - 1, Math.ceil(cy + reach)); y++) {
      for (let x = Math.max(0, Math.floor(cx - reach)); x <= Math.min(width - 1, Math.ceil(cx + reach)); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > radius * radius) continue
        const index = y * width + x
        hole[index] = 1
        if (power > strength[index]) strength[index] = power
      }
    }
  }
  let missing = 0
  for (const value of hole) missing += value
  if (missing === 0) return image
  const rgba = new Uint8ClampedArray(image.rgba)
  const known = new Uint8Array(width * height)
  const distance = new Float32Array(width * height)
  for (let index = 0; index < hole.length; index++) {
    if (hole[index] === 0) known[index] = 1
    else distance[index] = 1e6
  }
  const inf = 1e6
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      if (known[index] === 1) continue
      let best = distance[index]
      if (x > 0) best = Math.min(best, distance[index - 1] + 1)
      if (y > 0) best = Math.min(best, distance[index - width] + 1)
      if (x > 0 && y > 0) best = Math.min(best, distance[index - width - 1] + 1.4)
      if (x + 1 < width && y > 0) best = Math.min(best, distance[index - width + 1] + 1.4)
      distance[index] = best
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const index = y * width + x
      if (known[index] === 1) continue
      let best = distance[index]
      if (x + 1 < width) best = Math.min(best, distance[index + 1] + 1)
      if (y + 1 < height) best = Math.min(best, distance[index + width] + 1)
      if (x + 1 < width && y + 1 < height) best = Math.min(best, distance[index + width + 1] + 1.4)
      if (x > 0 && y + 1 < height) best = Math.min(best, distance[index + width - 1] + 1.4)
      distance[index] = best
    }
  }
  const order: number[] = []
  for (let index = 0; index < hole.length; index++) if (hole[index] === 1 && distance[index] < inf) order.push(index)
  order.sort((a, b) => distance[a] - distance[b])
  for (const index of order) {
    const x = index % width
    const y = Math.floor(index / width)
    let red = 0
    let green = 0
    let blue = 0
    let weight = 0
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy
      if (ny < 0 || ny >= height) continue
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue
        const nx = x + dx
        if (nx < 0 || nx >= width) continue
        const neighbor = ny * width + nx
        if (known[neighbor] === 0) continue
        const near = 1 / (dx * dx + dy * dy)
        const ahead = 1 + 1 / (1 + distance[neighbor])
        const sample = near * ahead
        const at = neighbor * 4
        red += rgba[at] * sample
        green += rgba[at + 1] * sample
        blue += rgba[at + 2] * sample
        weight += sample
      }
    }
    if (weight === 0) continue
    const at = index * 4
    const mix = strength[index]
    const nextRed = red / weight
    const nextGreen = green / weight
    const nextBlue = blue / weight
    rgba[at] = Math.round(image.rgba[at] * (1 - mix) + nextRed * mix)
    rgba[at + 1] = Math.round(image.rgba[at + 1] * (1 - mix) + nextGreen * mix)
    rgba[at + 2] = Math.round(image.rgba[at + 2] * (1 - mix) + nextBlue * mix)
    known[index] = 1
    distance[index] = 0
  }
  return { width, height, rgba }
}
