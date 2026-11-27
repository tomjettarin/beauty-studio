type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function refineMatte(image: Bitmap, person: Uint8Array): Uint8Array {
  const soft = featherEdge(featherEdge(bilateralAlpha(image, person), image.width, image.height), image.width, image.height)
  return snapToBackground(image, soft, person)
}

export function decontaminate(image: Bitmap, alpha: Uint8Array): Bitmap {
  if (alpha.length !== image.width * image.height) return image
  const rgba = new Uint8ClampedArray(image.rgba)
  const width = image.width
  const height = image.height
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const cover = alpha[index] / 255
      if (cover >= 0.94 || cover <= 0.05) continue
      let red = 0
      let green = 0
      let blue = 0
      let weight = 0
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const neighbor = ny * width + nx
          if (alpha[neighbor] > 28) continue
          const at = neighbor * 4
          red += rgba[at]
          green += rgba[at + 1]
          blue += rgba[at + 2]
          weight += 1
        }
      }
      if (weight === 0) continue
      const at = index * 4
      rgba[at] = unmix(rgba[at], red / weight, cover)
      rgba[at + 1] = unmix(rgba[at + 1], green / weight, cover)
      rgba[at + 2] = unmix(rgba[at + 2], blue / weight, cover)
    }
  }
  return { width, height, rgba }
}

function bilateralAlpha(image: Bitmap, person: Uint8Array): Uint8Array {
  const width = image.width
  const height = image.height
  const alpha = new Uint8Array(person.length)
  const spatial = 1.15
  const color = 32
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const at = index * 4
      let sum = 0
      let weight = 0
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const neighbor = ny * width + nx
          const from = neighbor * 4
          const dr = image.rgba[at] - image.rgba[from]
          const dg = image.rgba[at + 1] - image.rgba[from + 1]
          const db = image.rgba[at + 2] - image.rgba[from + 2]
          const sample =
            Math.exp(-(dx * dx + dy * dy) / (2 * spatial * spatial) - (dr * dr + dg * dg + db * db) / (2 * color * color))
          sum += person[neighbor] * sample
          weight += sample
        }
      }
      alpha[index] = weight === 0 ? person[index] : Math.round(sum / weight)
    }
  }
  return alpha
}

function snapToBackground(image: Bitmap, alpha: Uint8Array, person: Uint8Array): Uint8Array {
  const width = image.width
  const height = image.height
  const next = new Uint8Array(alpha.length)
  const sigma = 36
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      let red = 0
      let green = 0
      let blue = 0
      let weight = 0
      for (let dy = -3; dy <= 3; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -3; dx <= 3; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const neighbor = ny * width + nx
          if (person[neighbor] > 24) continue
          const at = neighbor * 4
          red += image.rgba[at]
          green += image.rgba[at + 1]
          blue += image.rgba[at + 2]
          weight += 1
        }
      }
      if (weight === 0) {
        next[index] = alpha[index]
        continue
      }
      const at = index * 4
      const dr = image.rgba[at] - red / weight
      const dg = image.rgba[at + 1] - green / weight
      const db = image.rgba[at + 2] - blue / weight
      const keep = 1 - Math.exp(-(dr * dr + dg * dg + db * db) / (2 * sigma * sigma))
      next[index] = Math.round(alpha[index] * keep)
    }
  }
  return next
}

function featherEdge(alpha: Uint8Array, width: number, height: number): Uint8Array {
  const next = new Uint8Array(alpha)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      let edge = alpha[index] > 0 && alpha[index] < 255
      if (!edge) {
      for (let dy = -2; dy <= 2 && !edge; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx
            const ny = y + dy
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
            if (Math.abs(alpha[ny * width + nx] - alpha[index]) > 48) edge = true
          }
        }
      }
      if (!edge) continue
      let sum = 0
      let count = 0
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          sum += alpha[ny * width + nx]
          count += 1
        }
      }
      next[index] = Math.round(sum / count)
    }
  }
  return next
}

function unmix(color: number, background: number, cover: number): number {
  const value = (color - background * (1 - cover)) / cover
  return Math.round(Math.min(255, Math.max(0, value)))
}
