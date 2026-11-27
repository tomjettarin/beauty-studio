import type { StickerKind } from "./types"

type Rgb = { r: number; g: number; b: number }

const INK: Record<StickerKind, Rgb> = {
  heart: { r: 214, g: 54, b: 78 },
  star: { r: 242, g: 184, b: 48 },
  glasses: { r: 36, g: 48, b: 64 },
  flower: { r: 232, g: 98, b: 146 },
  moon: { r: 244, g: 214, b: 120 },
  sun: { r: 255, g: 176, b: 46 },
  cloud: { r: 236, g: 244, b: 250 },
  spark: { r: 255, g: 214, b: 72 },
  diamond: { r: 92, g: 196, b: 214 },
  drop: { r: 64, g: 156, b: 214 },
  leaf: { r: 62, g: 158, b: 84 },
  bolt: { r: 255, g: 204, b: 48 },
  ring: { r: 212, g: 168, b: 72 },
  bow: { r: 214, g: 72, b: 112 },
  crown: { r: 232, g: 176, b: 52 },
  music: { r: 48, g: 56, b: 72 },
  balloon: { r: 232, g: 72, b: 86 },
  camera: { r: 54, g: 64, b: 78 },
  lips: { r: 196, g: 72, b: 92 },
  cat: { r: 244, g: 196, b: 132 },
}

export function stickerShade(kind: StickerKind, x: number, y: number): Rgb {
  const base = INK[kind]
  const lift = y < -0.12 ? 42 : y > 0.38 ? -28 : 8
  let color = shift(base, lift)
  if (kind === "heart" && (x + 0.28) ** 2 + (y + 0.32) ** 2 < 0.03) color = { r: 255, g: 196, b: 204 }
  if (kind === "flower" && x * x + y * y < 0.05) color = { r: 255, g: 206, b: 64 }
  if (kind === "cat" && ((x - 0.15) ** 2 + (y - 0.02) ** 2 < 0.006 || (x + 0.15) ** 2 + (y - 0.02) ** 2 < 0.006)) color = { r: 32, g: 28, b: 36 }
  if (kind === "cat" && x * x + (y - 0.16) ** 2 < 0.004) color = { r: 232, g: 112, b: 132 }
  if (kind === "sun" && x * x + y * y < 0.04) color = { r: 255, g: 236, b: 160 }
  if (kind === "moon" && (x - 0.12) ** 2 + (y + 0.08) ** 2 < 0.02) color = { r: 226, g: 186, b: 96 }
  if (kind === "cloud" && (x - 0.1) ** 2 + (y + 0.08) ** 2 < 0.03) color = { r: 255, g: 255, b: 255 }
  if (kind === "camera" && x * x + y * y < 0.04) color = { r: 120, g: 176, b: 204 }
  if (kind === "balloon" && (x + 0.12) ** 2 + (y + 0.18) ** 2 < 0.012) color = { r: 255, g: 180, b: 186 }
  if (kind === "glasses" && Math.abs(y) < 0.04 && Math.abs(x) < 0.42) color = { r: 210, g: 216, b: 222 }
  if (kind === "crown" && y < -0.05 && Math.abs(Math.abs(x) - 0.28) < 0.08) color = { r: 255, g: 228, b: 140 }
  if (kind === "bow" && Math.abs(x) < 0.08 && Math.abs(y) < 0.12) color = { r: 255, g: 214, b: 96 }
  if (kind === "diamond" && Math.abs(x) + Math.abs(y) < 0.22) color = { r: 210, g: 246, b: 255 }
  if (kind === "leaf" && Math.abs(x) < 0.04) color = { r: 28, g: 110, b: 52 }
  if (kind === "drop" && (x + 0.1) ** 2 + (y + 0.12) ** 2 < 0.02) color = { r: 186, g: 226, b: 255 }
  if (kind === "star" && Math.abs(x) < 0.08 && y < -0.15) color = { r: 255, g: 236, b: 170 }
  if (kind === "lips" && Math.abs(y) < 0.04) color = { r: 144, g: 42, b: 58 }
  if (kind === "ring" && x * x + y * y < 0.12) color = { r: 255, g: 232, b: 170 }
  if (kind === "music" && (x + 0.2) ** 2 + (y - 0.4) ** 2 < 0.02) color = { r: 24, g: 28, b: 36 }
  if (kind === "spark" && Math.abs(x) < 0.05 && Math.abs(y) < 0.05) color = { r: 255, g: 255, b: 230 }
  if (kind === "bolt" && x > -0.05 && x < 0.08 && y > -0.2 && y < 0.2) color = { r: 255, g: 244, b: 180 }
  return color
}

function shift(color: Rgb, amount: number): Rgb {
  return {
    r: clamp(color.r + amount),
    g: clamp(color.g + amount),
    b: clamp(color.b + amount),
  }
}

function clamp(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)))
}
