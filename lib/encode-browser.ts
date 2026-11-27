import { JPEG_QUALITY } from "./preview"

export async function encodeInBrowser(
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
