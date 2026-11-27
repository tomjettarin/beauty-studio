import { JPEG_QUALITY } from "./preview"

export async function encodeWithSkia(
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
