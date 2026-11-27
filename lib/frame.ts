import type { Recipe } from "./types"

type Frame = Recipe["frame"]

export function framedSize(width: number, height: number, frame: Frame): { width: number; height: number } {
  const swapped = frame.turns % 2 === 1
  let w = swapped ? height : width
  let h = swapped ? width : height
  const crop = usableCrop(frame)
  if (crop) {
    w = Math.max(1, Math.round(w * crop.w))
    h = Math.max(1, Math.round(h * crop.h))
  }
  return { width: w, height: h }
}

export function sourcePixel(
  x: number,
  y: number,
  width: number,
  height: number,
  frame: Frame,
): { x: number; y: number } | null {
  const swapped = frame.turns % 2 === 1
  const rotatedW = swapped ? height : width
  const rotatedH = swapped ? width : height
  const crop = usableCrop(frame)
  let ox = x
  let oy = y
  if (crop) {
    ox += Math.round(crop.x * rotatedW)
    oy += Math.round(crop.y * rotatedH)
  }
  if (ox < 0 || oy < 0 || ox >= rotatedW || oy >= rotatedH) return null
  if (frame.flipX) ox = rotatedW - 1 - ox
  if (frame.turns === 0) return { x: ox, y: oy }
  if (frame.turns === 1) return { x: oy, y: height - 1 - ox }
  if (frame.turns === 2) return { x: width - 1 - ox, y: height - 1 - oy }
  return { x: width - 1 - oy, y: ox }
}

export function frameOffset(width: number, height: number, frame: Frame): { x: number; y: number } {
  const swapped = frame.turns % 2 === 1
  const rotatedW = swapped ? height : width
  const rotatedH = swapped ? width : height
  const crop = usableCrop(frame)
  if (!crop) return { x: 0, y: 0 }
  return { x: Math.round(crop.x * rotatedW), y: Math.round(crop.y * rotatedH) }
}

function usableCrop(frame: Frame) {
  const crop = frame.crop
  if (!crop || crop.w <= 0 || crop.h <= 0) return null
  return crop
}
