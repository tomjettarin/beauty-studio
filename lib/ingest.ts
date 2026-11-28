export function acceptMime(mime: string): { ok: true } | { ok: false; message: string } {
  if (mime === "image/jpeg" || mime === "image/png" || mime === "image/webp" || mime === "image/heic" || mime === "image/heif") return { ok: true }
  return { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" }
}

export function orientationSwapsAxes(orientation: number): boolean {
  return orientation >= 5 && orientation <= 8
}

export function readExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return 1
    const marker = bytes[offset + 1]
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda) return 1
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    if (length < 2 || offset + 2 + length > bytes.length) return 1
    if (marker === 0xe1) {
      const orientation = orientationInApp1(bytes.subarray(offset + 4, offset + 2 + length))
      if (orientation !== null) return orientation
    }
    offset += 2 + length
  }
  return 1
}

function orientationInApp1(app1: Uint8Array): number | null {
  if (app1.length < 16) return null
  const exif = app1[0] === 0x45 && app1[1] === 0x78 && app1[2] === 0x69 && app1[3] === 0x66 && app1[4] === 0 && app1[5] === 0
  if (!exif) return null
  return orientationFromTiff(app1.subarray(6))
}

export function readEmbeddedOrientation(bytes: Uint8Array): number {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return readExifOrientation(bytes)
  const marker = [0x45, 0x78, 0x69, 0x66, 0, 0]
  for (let i = 0; i + marker.length + 8 < bytes.length; i++) {
    let match = true
    for (let k = 0; k < marker.length; k++) {
      if (bytes[i + k] !== marker[k]) {
        match = false
        break
      }
    }
    if (!match) continue
    const value = orientationFromTiff(bytes.subarray(i + marker.length))
    if (value !== null) return value
  }
  return 1
}

export function orientationFromTiff(tiff: Uint8Array): number | null {
  const little = tiff[0] === 0x49 && tiff[1] === 0x49
  const big = tiff[0] === 0x4d && tiff[1] === 0x4d
  if (!little && !big) return null
  const u16 = (index: number) => {
    if (index + 1 >= tiff.length) return 0
    return little ? tiff[index] | (tiff[index + 1] << 8) : (tiff[index] << 8) | tiff[index + 1]
  }
  const u32 = (index: number) => {
    if (index + 3 >= tiff.length) return 0
    return little
      ? tiff[index] | (tiff[index + 1] << 8) | (tiff[index + 2] << 16) | (tiff[index + 3] << 24)
      : (tiff[index] << 24) | (tiff[index + 1] << 16) | (tiff[index + 2] << 8) | tiff[index + 3]
  }
  if (u16(2) !== 0x2a) return null
  const ifd = u32(4)
  if (ifd + 2 > tiff.length) return null
  const count = u16(ifd)
  for (let entry = 0; entry < count; entry++) {
    const start = ifd + 2 + entry * 12
    if (start + 12 > tiff.length) return null
    if (u16(start) !== 0x0112) continue
    const value = u16(start + 8)
    return value >= 1 && value <= 8 ? value : 1
  }
  return null
}

export function fitLongEdge(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number; notice: string | null } {
  const long = Math.max(width, height)
  if (long <= maxEdge) return { width, height, notice: null }
  const scale = maxEdge / long
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
    notice: maxEdge === 4096 ? "ย่อเพื่อแต่งเหลือด้านยาว 4096" : null,
  }
}
