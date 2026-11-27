export function acceptMime(mime: string): { ok: true } | { ok: false; message: string } {
  if (mime === "image/jpeg" || mime === "image/png" || mime === "image/webp") return { ok: true }
  return { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" }
}

export function orientationSwapsAxes(orientation: number): boolean {
  return orientation >= 5 && orientation <= 8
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
