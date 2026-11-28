export type Box = { x: number; y: number; width: number; height: number }

/** Smallest face, as a fraction of the image height, the still search must cover. */
export const MIN_FACE_FRACTION = 0.025
/** A tile is sized so that face is this fraction of the tile, large enough for BlazeFace. */
export const TILE_FACE_FRACTION = 0.18
export const TILE_STEP = 0.7

export function faceTiles(width: number, height: number): Box[] {
  const whole: Box = { x: 0, y: 0, width, height }
  const facePx = Math.max(12, MIN_FACE_FRACTION * height)
  const tile = Math.min(Math.max(width, height), Math.max(64, Math.round(facePx / TILE_FACE_FRACTION)))
  const step = Math.max(1, Math.round(tile * TILE_STEP))
  if (tile >= width && tile >= height) return [whole]
  const tiles: Box[] = [whole]
  for (const y of stops(height, tile, step)) {
    for (const x of stops(width, tile, step)) {
      tiles.push({
        x,
        y,
        width: Math.min(tile, width - x),
        height: Math.min(tile, height - y),
      })
    }
  }
  return tiles
}

function stops(limit: number, tile: number, step: number): number[] {
  if (limit <= tile) return [0]
  const out: number[] = []
  for (let at = 0; at + tile <= limit; at += step) out.push(at)
  const last = limit - tile
  if (out[out.length - 1] !== last) out.push(last)
  return out
}

export function expandBox(box: Box, width: number, height: number, pad = 0.6): Box {
  const x = Math.max(0, Math.floor(box.x - box.width * pad))
  const y = Math.max(0, Math.floor(box.y - box.height * pad))
  const right = Math.min(width, Math.ceil(box.x + box.width * (1 + pad)))
  const bottom = Math.min(height, Math.ceil(box.y + box.height * (1 + pad)))
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) }
}

export function mapNormalized(nx: number, ny: number, crop: Box): { x: number; y: number } {
  return { x: crop.x + nx * crop.width, y: crop.y + ny * crop.height }
}

export function iou(a: Box, b: Box): number {
  const x1 = Math.max(a.x, b.x)
  const y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.width, b.x + b.width)
  const y2 = Math.min(a.y + a.height, b.y + b.height)
  const w = x2 - x1
  const h = y2 - y1
  if (w <= 0 || h <= 0) return 0
  const inter = w * h
  const union = a.width * a.height + b.width * b.height - inter
  return union <= 0 ? 0 : inter / union
}

export function dedupeBoxes<T extends { box: Box; score: number }>(items: T[], overlap = 0.3): T[] {
  const sorted = [...items].sort((a, b) => b.score - a.score)
  const kept: T[] = []
  for (const item of sorted) {
    if (kept.some((other) => iou(other.box, item.box) >= overlap)) continue
    kept.push(item)
  }
  return kept
}
