import { STICKER_KINDS, type StickerKind } from "./types"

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
  ears: { r: 244, g: 176, b: 164 },
  blushmark: { r: 236, g: 120, b: 132 },
  hearts: { r: 220, g: 64, b: 92 },
  sparkles: { r: 255, g: 214, b: 86 },
  ribbon: { r: 214, g: 72, b: 118 },
  butterfly: { r: 186, g: 120, b: 214 },
  cherry: { r: 214, g: 48, b: 72 },
  bunny: { r: 255, g: 228, b: 232 },
  halo: { r: 244, g: 208, b: 96 },
  rose: { r: 214, g: 64, b: 96 },
  lipstick: { r: 196, g: 56, b: 78 },
  pearl: { r: 236, g: 228, b: 220 },
  candy: { r: 255, g: 128, b: 168 },
  bear: { r: 196, g: 140, b: 96 },
  wing: { r: 186, g: 214, b: 236 },
  confetti: { r: 255, g: 176, b: 72 },
  tiara: { r: 232, g: 196, b: 96 },
  wink: { r: 255, g: 196, b: 72 },
  strawberry: { r: 214, g: 56, b: 72 },
  clover: { r: 72, g: 168, b: 96 },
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
  const detail = extraShade(kind, x, y)
  if (detail) color = detail
  return color
}

const EXTRA = new Set<StickerKind>(STICKER_KINDS.slice(20))

function ellipse(x: number, y: number, cx: number, cy: number, rx: number, ry = rx): boolean {
  const dx = (x - cx) / rx
  const dy = (y - cy) / ry
  return dx * dx + dy * dy <= 1
}

function heartShape(x: number, y: number): boolean {
  const yy = -y * 0.9 + 0.15
  const a = x * x + yy * yy - 1
  return a * a * a - x * x * yy * yy * yy <= 0
}

function heartAt(x: number, y: number, cx: number, cy: number, scale: number): boolean {
  return heartShape((x - cx) / scale, (y - cy) / scale)
}

function pointedEar(x: number, y: number, cx: number, tip: number, base: number, half: number): boolean {
  if (y > base || y < tip) return false
  const t = (y - tip) / (base - tip)
  return Math.abs(x - cx) <= half * (0.22 + 0.78 * t)
}

function starBurst(x: number, y: number, cx: number, cy: number, scale: number): boolean {
  const lx = (x - cx) / scale
  const ly = (y - cy) / scale
  const arm = (Math.abs(lx) < 0.16 && Math.abs(ly) < 1) || (Math.abs(ly) < 0.16 && Math.abs(lx) < 1)
  const diag = Math.abs(Math.abs(lx) - Math.abs(ly)) < 0.12 && Math.max(Math.abs(lx), Math.abs(ly)) < 0.72
  return arm || diag
}

export function stickerCovers(kind: StickerKind, x: number, y: number): boolean | null {
  if (!EXTRA.has(kind)) return null
  if (kind === "ears") return pointedEar(x, y, -0.42, -0.82, -0.02, 0.24) || pointedEar(x, y, 0.42, -0.82, -0.02, 0.24)
  if (kind === "blushmark") return ellipse(x, y, -0.4, 0.06, 0.28, 0.14) || ellipse(x, y, 0.4, 0.06, 0.28, 0.14)
  if (kind === "hearts") return heartAt(x, y, -0.38, 0.02, 0.34) || heartAt(x, y, 0.38, 0.02, 0.34)
  if (kind === "sparkles") return starBurst(x, y, 0, -0.12, 0.4) || starBurst(x, y, -0.5, 0.32, 0.22) || starBurst(x, y, 0.48, 0.26, 0.2)
  if (kind === "ribbon") {
    return ellipse(x, y, -0.36, -0.08, 0.32, 0.22) || ellipse(x, y, 0.36, -0.08, 0.32, 0.22) || (Math.abs(x) < 0.12 && Math.abs(y + 0.02) < 0.18) || (x < -0.08 && y > 0.02 && y < 0.62 && Math.abs(x + 0.28) < 0.16) || (x > 0.08 && y > 0.02 && y < 0.62 && Math.abs(x - 0.28) < 0.16)
  }
  if (kind === "butterfly") {
    return ellipse(x, y, -0.34, -0.18, 0.3, 0.22) || ellipse(x, y, 0.34, -0.18, 0.3, 0.22) || ellipse(x, y, -0.28, 0.22, 0.24, 0.18) || ellipse(x, y, 0.28, 0.22, 0.24, 0.18) || (Math.abs(x) < 0.05 && Math.abs(y) < 0.4)
  }
  if (kind === "cherry") {
    return ellipse(x, y, -0.24, 0.18, 0.22) || ellipse(x, y, 0.24, 0.18, 0.22) || (Math.abs(x + 0.1) < 0.03 && y < 0.18 && y > -0.42) || (Math.abs(x - 0.1) < 0.03 && y < 0.18 && y > -0.32) || ellipse(x, y, 0.16, -0.42, 0.16, 0.08)
  }
  if (kind === "bunny") return ellipse(x, y, 0, 0.18, 0.34) || pointedEar(x, y, -0.18, -0.78, 0.08, 0.14) || pointedEar(x, y, 0.18, -0.78, 0.08, 0.14)
  if (kind === "halo") {
    const dx = x / 0.62
    const dy = (y + 0.02) / 0.24
    const distance = Math.hypot(dx, dy)
    return distance > 0.72 && distance < 1
  }
  if (kind === "rose") {
    return ellipse(x, y, 0, 0.02, 0.16) || ellipse(x, y, -0.16, -0.1, 0.18) || ellipse(x, y, 0.16, -0.1, 0.18) || ellipse(x, y, -0.12, 0.16, 0.16) || ellipse(x, y, 0.12, 0.16, 0.16) || ellipse(x, y, 0, -0.18, 0.14) || (Math.abs(x) < 0.035 && y > 0.22 && y < 0.7) || ellipse(x, y, -0.16, 0.42, 0.14, 0.07)
  }
  if (kind === "lipstick") return (Math.abs(x) < 0.16 && y > -0.02 && y < 0.62) || (y <= -0.02 && y > -0.58 && Math.abs(x) < 0.16 * (1 - (-0.02 - y) / 0.7))
  if (kind === "pearl") return ellipse(x, y, -0.4, 0.08, 0.16) || ellipse(x, y, 0, 0, 0.2) || ellipse(x, y, 0.4, 0.08, 0.16)
  if (kind === "candy") {
    const wrap = (sign: number) => {
      const lx = sign * x
      return lx > 0.24 && lx < 0.62 && Math.abs(y) < 0.16 * (1 - (lx - 0.24) / 0.4)
    }
    return ellipse(x, y, 0, 0, 0.28, 0.2) || wrap(1) || wrap(-1)
  }
  if (kind === "bear") return ellipse(x, y, 0, 0.1, 0.38) || ellipse(x, y, -0.3, -0.32, 0.16) || ellipse(x, y, 0.3, -0.32, 0.16) || ellipse(x, y, 0, 0.22, 0.16, 0.12)
  if (kind === "wing") {
    const side = (sign: number) => {
      const lx = sign * x
      if (lx < 0.06 || lx > 0.78) return false
      const t = (lx - 0.06) / 0.72
      return y < 0.08 + 0.48 * (1 - t) && y > -0.06 - 0.32 * Math.sin(t * Math.PI)
    }
    return side(1) || side(-1)
  }
  if (kind === "confetti") {
    const box = (cx: number, cy: number, s: number) => Math.abs(x - cx) < s && Math.abs(y - cy) < s
    return ellipse(x, y, -0.42, -0.28, 0.1) || ellipse(x, y, 0.36, -0.18, 0.09) || ellipse(x, y, 0.08, 0.36, 0.1) || box(-0.22, 0.22, 0.08) || box(0.4, 0.28, 0.07) || box(0.02, -0.36, 0.07) || box(-0.34, 0.02, 0.06)
  }
  if (kind === "tiara") {
    const peak = (cx: number) => y <= 0.08 && y > -0.5 && Math.abs(x - cx) < 0.14 * (1 - (0.08 - y) / 0.58)
    return (y > 0.02 && y < 0.28 && Math.abs(x) < 0.66) || peak(-0.36) || peak(0) || peak(0.36)
  }
  if (kind === "wink") return ellipse(x, y, 0, 0.08, 0.42)
  if (kind === "strawberry") return (y > -0.12 && y < 0.55 && Math.abs(x) < 0.36 * (1 - Math.max(0, y - 0.2) / 0.55)) || ellipse(x, y, -0.1, -0.28, 0.12, 0.08) || ellipse(x, y, 0.1, -0.28, 0.12, 0.08)
  if (kind === "clover") return ellipse(x, y, 0, -0.28, 0.18) || ellipse(x, y, -0.22, 0, 0.18) || ellipse(x, y, 0.22, 0, 0.18) || ellipse(x, y, 0, 0.2, 0.16) || (Math.abs(x) < 0.035 && y > 0.12 && y < 0.62)
  return ellipse(x, y, 0, 0, 0.3)
}

function extraShade(kind: StickerKind, x: number, y: number): Rgb | null {
  if (!EXTRA.has(kind)) return null
  const ink = INK[kind]
  if (kind === "ears" && y < -0.16 && y > -0.62 && Math.abs(Math.abs(x) - 0.42) < 0.08) return { r: 255, g: 214, b: 206 }
  if (kind === "blushmark") return { r: ink.r, g: ink.g + (Math.abs(y - 0.06) < 0.04 ? 28 : 0), b: ink.b }
  if (kind === "hearts" && (x + 0.5) ** 2 + (y + 0.12) ** 2 < 0.012) return { r: 255, g: 210, b: 214 }
  if (kind === "bear") {
    if ((x - 0.12) ** 2 + (y - 0.02) ** 2 < 0.004 || (x + 0.12) ** 2 + (y - 0.02) ** 2 < 0.004) return { r: 48, g: 32, b: 28 }
    if (x * x + (y - 0.24) ** 2 < 0.006) return { r: 72, g: 44, b: 36 }
    if (ellipse(x, y, 0, 0.22, 0.16, 0.12)) return { r: 232, g: 196, b: 160 }
    if ((x - 0.3) ** 2 + (y + 0.32) ** 2 < 0.008 || (x + 0.3) ** 2 + (y + 0.32) ** 2 < 0.008) return { r: 232, g: 176, b: 140 }
  }
  if (kind === "bunny") {
    if ((x - 0.1) ** 2 + (y - 0.12) ** 2 < 0.004 || (x + 0.1) ** 2 + (y - 0.12) ** 2 < 0.004) return { r: 48, g: 36, b: 40 }
    if (x * x + (y - 0.28) ** 2 < 0.006) return { r: 232, g: 120, b: 140 }
  }
  if (kind === "wink") {
    if ((x + 0.14) ** 2 + (y - 0.02) ** 2 < 0.008) return { r: 48, g: 36, b: 28 }
    if (Math.abs(y - 0.02) < 0.025 && x > 0.04 && x < 0.26) return { r: 48, g: 36, b: 28 }
    if (x * x + (y - 0.22) ** 2 < 0.01) return { r: 214, g: 96, b: 110 }
  }
  if (kind === "tiara" && ((x) ** 2 + (y + 0.08) ** 2 < 0.008 || (x - 0.36) ** 2 + y * y < 0.006 || (x + 0.36) ** 2 + y * y < 0.006)) return { r: 255, g: 246, b: 220 }
  if (kind === "strawberry" && [[-0.12, 0.08], [0.1, 0.16], [0, 0.28], [0.14, 0.32], [-0.08, 0.4]].some(([sx, sy]) => (x - sx) ** 2 + (y - sy) ** 2 < 0.003)) return { r: 255, g: 214, b: 120 }
  if (kind === "lipstick" && y < -0.02) return { r: 214, g: 64, b: 86 }
  if (kind === "pearl" && (x) ** 2 + (y + 0.08) ** 2 < 0.012) return { r: 255, g: 252, b: 248 }
  if (kind === "cherry" && ellipse(x, y, 0.16, -0.42, 0.16, 0.08)) return { r: 72, g: 158, b: 84 }
  if (kind === "butterfly" && Math.abs(x) < 0.05) return { r: 92, g: 56, b: 48 }
  if (kind === "rose" && x * x + (y - 0.02) ** 2 < 0.012) return { r: 255, g: 196, b: 206 }
  if (kind === "ribbon" && Math.abs(x) < 0.12 && Math.abs(y + 0.02) < 0.18) return { r: 255, g: 214, b: 120 }
  if (kind === "candy" && Math.abs(x) < 0.08) return { r: 255, g: 236, b: 246 }
  if (kind === "halo" && x > 0.1 && y < 0) return { r: 255, g: 244, b: 200 }
  if (kind === "sparkles" && Math.abs(x) < 0.05 && y < -0.12) return { r: 255, g: 252, b: 230 }
  if (kind === "clover" && Math.abs(x) < 0.035 && y > 0.12) return { r: 48, g: 120, b: 64 }
  if (kind === "wing" && Math.abs(y) < 0.04) return { r: 255, g: 255, b: 255 }
  if (kind === "confetti" && x < 0) return { r: 232, g: 96, b: 128 }
  return null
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
