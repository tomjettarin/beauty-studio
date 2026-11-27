import { framedSize } from "./frame"
import { STUDIO_LIMITS, type Recipe } from "./types"

export const PREVIEW_STRIDE = 2
export const EXPORT_STRIDE = 1
export const JPEG_QUALITY = STUDIO_LIMITS.jpegQuality

export function exportPixelSize(
  sourceWidth: number,
  sourceHeight: number,
  frame: Recipe["frame"],
): { width: number; height: number } {
  return framedSize(sourceWidth, sourceHeight, frame)
}

export function previewPixelSize(exportWidth: number, exportHeight: number): { width: number; height: number } {
  const long = Math.max(exportWidth, exportHeight)
  if (long <= STUDIO_LIMITS.previewLongEdge) return { width: exportWidth, height: exportHeight }
  const scale = STUDIO_LIMITS.previewLongEdge / long
  return {
    width: Math.max(1, Math.round(exportWidth * scale)),
    height: Math.max(1, Math.round(exportHeight * scale)),
  }
}
