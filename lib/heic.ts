import { orientationSwapsAxes, readEmbeddedOrientation } from "./ingest"

export type DecodedImage = { width: number; height: number; rgba: Uint8ClampedArray }

type HeifHandle = object

type HeifImage = {
  get_width: () => number
  get_height: () => number
  handle: HeifHandle
  display: (
    image: { data: Uint8ClampedArray; width: number; height: number },
    callback: (result: { data: Uint8ClampedArray; width: number; height: number } | null) => void,
  ) => void
}

export type HeifApi = {
  HeifDecoder: new () => { decode: (bytes: Uint8Array) => HeifImage[] }
  heif_image_handle_is_primary_image?: (handle: HeifHandle) => number | boolean
}

type HeifFactory = (options: { wasmBinary: Uint8Array }) => HeifApi | Promise<HeifApi>

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "dinf", "stbl", "edts", "udta", "meta", "iprp", "ipco", "iref", "meco", "moof", "traf"])

export function isHeicFile(file: { type: string; name: string }): boolean {
  const name = file.name.toLowerCase()
  return name.endsWith(".heic") || name.endsWith(".heif") || file.type === "image/heic" || file.type === "image/heif"
}

export async function bitmapFromFile(file: Blob & { name?: string; type: string }): Promise<ImageBitmap> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    if (bitmap.width > 0 && bitmap.height > 0) return bitmap
    bitmap.close()
  } catch {
    /* Chrome has no native HEIC decoder. The wasm fallback below stays on this machine. */
  }
  if (!isHeicFile({ type: file.type, name: file.name ?? "" })) throw new Error("เปิดรูปไม่สำเร็จ")
  const decoded = await decodeHeic(new Uint8Array(await file.arrayBuffer()), await loadBrowserHeif())
  return bitmapFromRgba(decoded)
}

export async function decodeHeic(bytes: Uint8Array, api: HeifApi): Promise<DecodedImage> {
  const images = new api.HeifDecoder().decode(bytes)
  const image = primaryImage(api, images)
  const displayed = await displayImage(image)
  const orientation = readEmbeddedOrientation(bytes)
  if (orientation === 1 || heifHasTransform(bytes)) return displayed
  return orientRgba(displayed.width, displayed.height, displayed.rgba, orientation)
}

export function heifHasTransform(bytes: Uint8Array): boolean {
  return walkBoxes(bytes, 0, bytes.length)
}

export function orientRgba(width: number, height: number, rgba: Uint8ClampedArray, orientation: number): DecodedImage {
  if (orientation < 2 || orientation > 8) return { width, height, rgba }
  const swap = orientationSwapsAxes(orientation)
  const dw = swap ? height : width
  const dh = swap ? width : height
  const dst = new Uint8ClampedArray(dw * dh * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [nx, ny] = placed(x, y, width, height, orientation)
      const si = (y * width + x) * 4
      const di = (ny * dw + nx) * 4
      dst[di] = rgba[si] ?? 0
      dst[di + 1] = rgba[si + 1] ?? 0
      dst[di + 2] = rgba[si + 2] ?? 0
      dst[di + 3] = rgba[si + 3] ?? 255
    }
  }
  return { width: dw, height: dh, rgba: dst }
}

function placed(x: number, y: number, width: number, height: number, orientation: number): [number, number] {
  if (orientation === 2) return [width - 1 - x, y]
  if (orientation === 3) return [width - 1 - x, height - 1 - y]
  if (orientation === 4) return [x, height - 1 - y]
  if (orientation === 5) return [y, x]
  if (orientation === 6) return [height - 1 - y, x]
  if (orientation === 7) return [height - 1 - y, width - 1 - x]
  return [y, width - 1 - x]
}

function primaryImage(api: HeifApi, images: HeifImage[]): HeifImage {
  if (images.length === 0) throw new Error("เปิด HEIC ไม่ได้")
  const flag = api.heif_image_handle_is_primary_image
  if (flag) {
    const hit = images.find((image) => Boolean(flag(image.handle)))
    if (hit) return hit
  }
  const first = images[0]
  if (!first) throw new Error("เปิด HEIC ไม่ได้")
  return first
}

function displayImage(image: HeifImage): Promise<DecodedImage> {
  const width = image.get_width()
  const height = image.get_height()
  if (width < 1 || height < 1) return Promise.reject(new Error("เปิด HEIC ไม่ได้"))
  const data = new Uint8ClampedArray(width * height * 4)
  return new Promise((resolve, reject) => {
    image.display({ data, width, height }, (result) => {
      if (!result) {
        reject(new Error("เปิด HEIC ไม่ได้"))
        return
      }
      resolve({ width: result.width, height: result.height, rgba: result.data })
    })
  })
}

let browserHeif: Promise<HeifApi> | null = null

export function loadBrowserHeif(): Promise<HeifApi> {
  browserHeif ??= loadHeifScript()
  return browserHeif
}

async function loadHeifScript(): Promise<HeifApi> {
  await injectScript("/heif/libheif.js")
  const factory = (globalThis as { libheif?: HeifFactory }).libheif
  if (!factory) throw new Error("เปิด HEIC ไม่ได้")
  const response = await fetch("/heif/libheif.wasm")
  if (!response.ok) throw new Error("เปิด HEIC ไม่ได้")
  const wasm = new Uint8Array(await response.arrayBuffer())
  return startHeif(factory, wasm)
}

export async function startHeif(factory: HeifFactory, wasm: Uint8Array): Promise<HeifApi> {
  const loaded = factory({ wasmBinary: wasm })
  if (typeof (loaded as Promise<HeifApi>).then === "function") return loaded as Promise<HeifApi>
  return loaded as HeifApi
}

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve()
      return
    }
    const script = document.createElement("script")
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("เปิด HEIC ไม่ได้"))
    document.head.appendChild(script)
  })
}

function bitmapFromRgba(image: DecodedImage): Promise<ImageBitmap> {
  const canvas = document.createElement("canvas")
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext("2d")
  if (!ctx) return Promise.reject(new Error("เปิด HEIC ไม่ได้"))
  const pixels = new Uint8ClampedArray(image.width * image.height * 4)
  pixels.set(image.rgba)
  ctx.putImageData(new ImageData(pixels, image.width, image.height), 0, 0)
  return createImageBitmap(canvas)
}

function walkBoxes(bytes: Uint8Array, start: number, end: number): boolean {
  let offset = start
  while (offset + 8 <= end) {
    let size = readU32(bytes, offset)
    const type = String.fromCharCode(bytes[offset + 4] ?? 0, bytes[offset + 5] ?? 0, bytes[offset + 6] ?? 0, bytes[offset + 7] ?? 0)
    let header = 8
    if (size === 1) {
      if (offset + 16 > end) return false
      size = readU32(bytes, offset + 12)
      header = 16
    } else if (size === 0) size = end - offset
    if (size < header || offset + size > end) return false
    if (type === "irot" || type === "imir") return true
    const content = offset + header
    const boxEnd = offset + size
    if (type === "meta") {
      if (content + 4 <= boxEnd && walkBoxes(bytes, content + 4, boxEnd)) return true
    } else if (CONTAINERS.has(type) && walkBoxes(bytes, content, boxEnd)) return true
    offset += size
  }
  return false
}

function readU32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) * 16777216) + ((bytes[offset + 1] ?? 0) << 16) + ((bytes[offset + 2] ?? 0) << 8) + (bytes[offset + 3] ?? 0)
}
