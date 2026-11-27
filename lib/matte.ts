type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export function refineMatte(image: Bitmap, person: Uint8Array): Uint8Array {
  const radius = Math.max(3, Math.min(18, Math.round(Math.min(image.width, image.height) / 55)))
  const snapped = snap(image, bilateralAlpha(image, person), person, radius, 18)
  const soft = featherEdge(snapped, image.width, image.height)
  return snap(image, soft, person, 3, 16)
}

export function decontaminate(image: Bitmap, alpha: Uint8Array): Bitmap {
  if (alpha.length !== image.width * image.height) return image
  const rgba = new Uint8ClampedArray(image.rgba)
  const width = image.width
  const height = image.height
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const cover = alpha[index]
      if (cover >= 240 || cover <= 12) continue
      let foreR = 0
      let foreG = 0
      let foreB = 0
      let foreW = 0
      let backR = 0
      let backG = 0
      let backB = 0
      let backW = 0
      for (let dy = -8; dy <= 8; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -8; dx <= 8; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const neighbor = ny * width + nx
          const sample = alpha[neighbor]
          if (sample < 240 && sample > 28) continue
          const at = neighbor * 4
          const weight = 1 / (1 + dx * dx + dy * dy)
          if (sample >= 240) {
            foreR += rgba[at] * weight
            foreG += rgba[at + 1] * weight
            foreB += rgba[at + 2] * weight
            foreW += weight
          } else {
            backR += rgba[at] * weight
            backG += rgba[at + 1] * weight
            backB += rgba[at + 2] * weight
            backW += weight
          }
        }
      }
      if (foreW === 0 || backW === 0) continue
      const at = index * 4
      const dr = rgba[at] - backR / backW
      const dg = rgba[at + 1] - backG / backW
      const db = rgba[at + 2] - backB / backW
      const fr = rgba[at] - foreR / foreW
      const fg = rgba[at + 1] - foreG / foreW
      const fb = rgba[at + 2] - foreB / foreW
      const backgroundLike = dr * dr + dg * dg + db * db + 144 < fr * fr + fg * fg + fb * fb
      if (!backgroundLike) continue
      rgba[at] = Math.round(foreR / foreW)
      rgba[at + 1] = Math.round(foreG / foreW)
      rgba[at + 2] = Math.round(foreB / foreW)
    }
  }
  return { width, height, rgba }
}

function bilateralAlpha(image: Bitmap, person: Uint8Array): Uint8Array {
  const width = image.width
  const height = image.height
  const alpha = new Uint8Array(person.length)
  const radius = Math.max(2, Math.min(10, Math.round(Math.min(width, height) / 80)))
  const spatial = radius * 0.55
  const color = 32
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const at = index * 4
      const here = person[index]
      if (here === 0 || here === 255) {
        const left = x - radius
        const right = x + radius
        const up = y - radius
        const down = y + radius
        if (
          left >= 0 &&
          right < width &&
          up >= 0 &&
          down < height &&
          person[y * width + left] === here &&
          person[y * width + right] === here &&
          person[up * width + x] === here &&
          person[down * width + x] === here
        ) {
          alpha[index] = here
          continue
        }
      }
      let sum = 0
      let weight = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -radius; dx <= radius; dx++) {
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

function nearBackground(person: Uint8Array, x: number, y: number, width: number, height: number, reach: number): boolean {
  for (let step = 2; step <= reach; step += 2) {
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4
      const nx = x + Math.round(Math.cos(angle) * step)
      const ny = y + Math.round(Math.sin(angle) * step)
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return true
      if (person[ny * width + nx] <= 24) return true
    }
  }
  return false
}

function snap(image: Bitmap, alpha: Uint8Array, person: Uint8Array, reach: number, sigma: number): Uint8Array {
  const width = image.width
  const height = image.height
  const next = new Uint8Array(alpha)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      if (alpha[index] < 28 || !nearBackground(person, x, y, width, height, reach)) continue
      let red = 0
      let green = 0
      let blue = 0
      let weight = 0
      for (let dy = -reach; dy <= reach; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -reach; dx <= reach; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          if (person[ny * width + nx] > 24) continue
          const at = (ny * width + nx) * 4
          red += image.rgba[at]
          green += image.rgba[at + 1]
          blue += image.rgba[at + 2]
          weight += 1
        }
      }
      if (weight === 0) continue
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

