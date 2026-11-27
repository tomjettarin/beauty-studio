export function studioView(input: {
  hasPhoto: boolean
  faceCount: number
  camera: boolean
  model: "idle" | "loading" | "ready" | "failed"
  cameraError: boolean
}): {
  headline: string | null
  facePick: boolean
  panels: { skin: boolean; shape: boolean; makeup: boolean }
  cameraLine: string | null
} {
  const faceTools = input.hasPhoto && input.faceCount > 0 && !input.camera ? true : input.hasPhoto && input.faceCount > 0
  return {
    headline: headline(input),
    facePick: input.hasPhoto && !input.camera && input.faceCount > 0,
    panels: {
      skin: faceTools && input.model === "ready",
      shape: faceTools && input.model === "ready",
      makeup: faceTools && input.model === "ready",
    },
    cameraLine: input.cameraError
      ? "ใช้กล้องไม่ได้ เปิดรูปจากเครื่องแทนได้"
      : input.camera
        ? "กล้องสดแต่งทุกหน้าที่เห็นพร้อมกัน"
        : null,
  }
}

function headline(input: {
  hasPhoto: boolean
  faceCount: number
  model: "idle" | "loading" | "ready" | "failed"
}): string | null {
  if (input.model === "failed") return "โหลดตัวจับหน้าไม่สำเร็จ"
  if (input.model === "loading") return "กำลังเตรียมตัวจับหน้า"
  if (!input.hasPhoto) return "รูปและวิดีโออยู่บนเครื่องนี้"
  if (input.faceCount === 0) return "ไม่เจอหน้า แสง สี ครอป และข้อความยังใช้ได้"
  return null
}
