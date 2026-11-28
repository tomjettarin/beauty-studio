import type { FaceAdjust } from "./types"

export const INTERACTIVE_LONG_EDGE = 1600

export type PaintNote = { kind: string; ms: number }

const notes: PaintNote[] = []

export function interactivePixelSize(width: number, height: number, viewLong: number): { width: number; height: number } {
  const long = Math.max(width, height, 1)
  const requested = viewLong > 1 ? viewLong : Math.min(long, 1280)
  const cap = Math.min(INTERACTIVE_LONG_EDGE, Math.max(1, Math.round(requested)))
  if (long <= cap) return { width, height }
  const scale = cap / long
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export function shapeGain(iod: number, imageHeight: number): number {
  if (iod <= 0) return 1
  const fraction = iod / Math.max(1, imageHeight)
  if (fraction >= 0.07) return 1
  return Math.min(2.5, 0.07 / Math.max(fraction, 0.012))
}

export function scaleShape(shape: FaceAdjust["shape"], gain: number): FaceAdjust["shape"] {
  if (gain === 1) return shape
  return {
    jaw: shape.jaw * gain,
    cheek: shape.cheek * gain,
    chin: shape.chin * gain,
    forehead: shape.forehead * gain,
    nose: shape.nose * gain,
    eye: shape.eye * gain,
    lip: shape.lip * gain,
  }
}

export function warpStride(width: number, height: number): number {
  const long = Math.max(width, height)
  if (long <= 256) return 1
  return Math.max(2, Math.round(long / 180))
}

export function blurRadius(iod: number): number {
  if (iod <= 0) return 1
  return Math.max(1, Math.round(iod * 0.45))
}

export function notePaint(kind: string, ms: number): void {
  notes.push({ kind, ms })
  if (notes.length > 48) notes.shift()
  const host = globalThis as { __studioPaints?: PaintNote[] }
  host.__studioPaints = notes.slice()
}

export function noteTask(ms: number): void {
  const host = globalThis as { __studioTasks?: number[] }
  const tasks = host.__studioTasks ?? []
  tasks.push(ms)
  if (tasks.length > 48) tasks.shift()
  host.__studioTasks = tasks
}
