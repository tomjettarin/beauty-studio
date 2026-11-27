import { framedSize } from "./frame"
import { STUDIO_LIMITS, type Recipe } from "./types"

export const PREVIEW_STRIDE = 2
export const EXPORT_STRIDE = 1
export const JPEG_QUALITY = STUDIO_LIMITS.jpegQuality

export function exportPixelSize(sourceWidth: number, sourceHeight: number, frame: Recipe["frame"]): { width: number; height: number } {
  return framedSize(sourceWidth, sourceHeight, frame)
}

export async function encodeImage(
  image: { width: number; height: number; rgba: Uint8ClampedArray },
  mime: "image/png" | "image/jpeg",
): Promise<Uint8Array> {
  if (typeof OffscreenCanvas !== "undefined") return encodeOffscreen(image, mime)
  return encodeWithSkia(image, mime)
}

async function encodeOffscreen(
  image: { width: number; height: number; rgba: Uint8ClampedArray },
  mime: "image/png" | "image/jpeg",
): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext("2d")
  if (!context) throw new Error("วาดไฟล์ไม่ได้")
  context.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0)
  const blob = await canvas.convertToBlob({ type: mime, quality: JPEG_QUALITY })
  return new Uint8Array(await blob.arrayBuffer())
}

async function encodeWithSkia(
  image: { width: number; height: number; rgba: Uint8ClampedArray },
  mime: "image/png" | "image/jpeg",
): Promise<Uint8Array> {
  const { createCanvas } = await import("@napi-rs/canvas")
  const canvas = createCanvas(image.width, image.height)
  const context = canvas.getContext("2d")
  const pixels = context.createImageData(image.width, image.height)
  pixels.data.set(image.rgba)
  context.putImageData(pixels, 0, 0)
  const encoded = mime === "image/jpeg" ? canvas.toBuffer(mime, Math.round(JPEG_QUALITY * 100)) : canvas.toBuffer(mime)
  return new Uint8Array(encoded.buffer, encoded.byteOffset, encoded.byteLength)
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
