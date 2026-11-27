import { encodeInBrowser } from "./encode-browser"
import { JPEG_QUALITY, previewPixelSize, exportPixelSize, PREVIEW_STRIDE, EXPORT_STRIDE } from "./preview"

export { EXPORT_STRIDE, JPEG_QUALITY, PREVIEW_STRIDE, exportPixelSize, previewPixelSize }

export async function encodeImage(
  image: { width: number; height: number; rgba: Uint8ClampedArray },
  mime: "image/png" | "image/jpeg",
): Promise<Uint8Array> {
  if (typeof OffscreenCanvas !== "undefined") return encodeInBrowser(image, mime)
  const node = await import("./encode-node")
  return node.encodeWithSkia(image, mime)
}
