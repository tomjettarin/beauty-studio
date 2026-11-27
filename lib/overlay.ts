import type { Rgb } from "./skin"
import {
  CHIN,
  FOREHEAD,
  LEFT_CHEEK,
  LEFT_EYE_OUTER,
  NOSE_TIP,
  RIGHT_CHEEK,
  RIGHT_EYE_OUTER,
  interocular,
  type Point,
} from "./topology"
import { decontaminate, refineMatte } from "./matte"
import { stickerCovers, stickerShade } from "./sticker-art"
import { STUDIO_LIMITS, type Recipe, type Sticker, type StickerKind, type TextLayer } from "./types"

type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

const ANCHOR: Record<Sticker["anchor"], number> = {
  forehead: FOREHEAD,
  leftCheek: LEFT_CHEEK,
  rightCheek: RIGHT_CHEEK,
  nose: NOSE_TIP,
  chin: CHIN,
}

export function textBox(width: number, height: number, text: TextLayer): { cx: number; cy: number; fontPx: number } {
  const short = Math.min(width, height)
  const size = Math.min(50, Math.max(0, text.size))
  return {
    cx: width / 2 + (text.x / 50) * (width / 2),
    cy: height / 2 + (text.y / 50) * (height / 2),
    fontPx: short * (0.02 + (size / 50) * 0.06),
  }
}

export function stickerPose(points: Point[], sticker: Sticker): { x: number; y: number; size: number; rotation: number } {
  const span = interocular(points)
  const anchor = points[ANCHOR[sticker.anchor]]
  return {
    x: anchor.x + sticker.dx * span,
    y: anchor.y + sticker.dy * span,
    size: span * (0.12 + (sticker.scale / 100) * 0.28),
    rotation:
      Math.atan2(points[RIGHT_EYE_OUTER].y - points[LEFT_EYE_OUTER].y, points[RIGHT_EYE_OUTER].x - points[LEFT_EYE_OUTER].x) +
      (sticker.turn ?? 0),
  }
}

export function compositeBackground(sharp: Rgb, blurred: Rgb, person: number, blurAmount: number): Rgb {
  if (blurAmount <= 0) return sharp
  const t = person / 255
  return {
    r: sharp.r * t + blurred.r * (1 - t),
    g: sharp.g * t + blurred.g * (1 - t),
    b: sharp.b * t + blurred.b * (1 - t),
  }
}

export function blurSigma(width: number, height: number, blurAmount: number): number {
  if (blurAmount <= 0) return 0
  return Math.min(width, height) * 0.04 * (blurAmount / 100)
}

export function pickLayer(
  width: number,
  height: number,
  faces: { points: Point[] }[],
  stickers: Sticker[],
  texts: TextLayer[],
  x: number,
  y: number,
  selected: { kind: "sticker" | "text"; id: string } | null,
): { kind: "sticker" | "text"; id: string; mode: "move" | "scale" | "rotate" } | null {
  if (selected?.kind === "sticker") {
    const sticker = stickers.find((item) => item.id === selected.id)
    const points = sticker ? pointsFor(faces, sticker.face) : null
    if (sticker && points) {
      const pose = stickerPose(points, sticker)
      const handle = Math.max(12, pose.size * 0.28)
      const up = pose.rotation - Math.PI / 2
      if (Math.hypot(x - (pose.x + Math.cos(up) * pose.size * 1.35), y - (pose.y + Math.sin(up) * pose.size * 1.35)) <= handle) {
        return { kind: "sticker", id: sticker.id, mode: "rotate" }
      }
      const corner = pose.rotation + Math.PI / 4
      if (Math.hypot(x - (pose.x + Math.cos(corner) * pose.size), y - (pose.y + Math.sin(corner) * pose.size)) <= handle) {
        return { kind: "sticker", id: sticker.id, mode: "scale" }
      }
    }
  }
  for (let index = stickers.length - 1; index >= 0; index--) {
    const sticker = stickers[index]
    const points = pointsFor(faces, sticker.face)
    if (points && stickerHit(points, sticker, x, y)) return { kind: "sticker", id: sticker.id, mode: "move" }
  }
  for (let index = texts.length - 1; index >= 0; index--) {
    const text = texts[index]
    if (textHit(width, height, text, x, y)) return { kind: "text", id: text.id, mode: "move" }
  }
  return null
}

export function stickerHit(points: Point[], sticker: Sticker, x: number, y: number): boolean {
  const pose = stickerPose(points, sticker)
  const unit = pose.size * 0.92
  if (unit <= 0) return false
  const dx = x + 0.5 - pose.x
  const dy = y + 0.5 - pose.y
  const localX = (dx * Math.cos(-pose.rotation) - dy * Math.sin(-pose.rotation)) / unit
  const localY = (dx * Math.sin(-pose.rotation) + dy * Math.cos(-pose.rotation)) / unit
  return stickerContains(sticker.kind, localX, localY)
}

export function textHit(width: number, height: number, text: TextLayer, x: number, y: number): boolean {
  if (text.body.length === 0) return false
  const box = textBox(width, height, text)
  const halfW = Math.max(box.fontPx, text.body.length * box.fontPx * 0.55)
  const halfH = box.fontPx * 0.7
  return Math.abs(x - box.cx) <= halfW && Math.abs(y - box.cy) <= halfH
}

function pointsFor(faces: { points: Point[] }[], face: Sticker["face"]): Point[] | null {
  const index = face === "all" ? 0 : face
  return faces[index]?.points ?? null
}

export function clipStickers(stickers: Recipe["stickers"]): Recipe["stickers"] {
  return stickers.slice(0, STUDIO_LIMITS.maxStickers)
}

export function clipTexts(texts: Recipe["texts"]): Recipe["texts"] {
  return texts.slice(0, STUDIO_LIMITS.maxTexts)
}

export function paintScene(
  image: Bitmap,
  faces: { points: Point[]; person: Uint8Array | null }[],
  recipe: Recipe,
): Bitmap {
  const blurred = applyPersonBlur(image, faces, recipe.backgroundBlur)
  const raw = combinedPerson(blurred, faces)
  const needsEdge = Boolean(recipe.backgroundHex || recipe.backgroundPhoto || recipe.backgroundClear)
  const person = needsEdge && raw ? refineMatte(blurred, raw) : raw
  const plate = needsEdge && person ? decontaminate(blurred, person) : blurred
  const backed = paintBackdrop(plate, person, recipe.backgroundHex ?? null)
  const photo = recipe.backgroundPhoto && photoBackdrop ? paintPhotoBackdrop(backed, person, photoBackdrop) : backed
  const cut = recipe.backgroundClear ? cutoutPerson(photo, person) : photo
  paintStickers(cut, faces, recipe.stickers)
  paintTexts(cut, recipe.texts)
  return cut
}

let photoBackdrop: Bitmap | null = null

export function setPhotoBackdrop(image: Bitmap | null) {
  photoBackdrop = image
}

export function cutoutPerson(image: Bitmap, person: Uint8Array | null): Bitmap {
  if (!person || person.length !== image.width * image.height) return image
  const rgba = image.rgba.slice()
  for (let i = 0; i < person.length; i++) rgba[i * 4 + 3] = person[i]
  return { width: image.width, height: image.height, rgba }
}

export function paintPhotoBackdrop(image: Bitmap, person: Uint8Array | null, photo: Bitmap): Bitmap {
  if (!person || person.length !== image.width * image.height) return image
  const rgba = image.rgba.slice()
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const keep = person[y * image.width + x] / 255
      if (keep >= 0.98) continue
      const sx = Math.min(photo.width - 1, Math.floor((x / image.width) * photo.width))
      const sy = Math.min(photo.height - 1, Math.floor((y / image.height) * photo.height))
      const from = (sy * photo.width + sx) * 4
      const at = (y * image.width + x) * 4
      rgba[at] = Math.round(image.rgba[at] * keep + photo.rgba[from] * (1 - keep))
      rgba[at + 1] = Math.round(image.rgba[at + 1] * keep + photo.rgba[from + 1] * (1 - keep))
      rgba[at + 2] = Math.round(image.rgba[at + 2] * keep + photo.rgba[from + 2] * (1 - keep))
    }
  }
  return { width: image.width, height: image.height, rgba }
}

function combinedPerson(image: Bitmap, faces: { person: Uint8Array | null }[]): Uint8Array | null {
  const person = new Uint8Array(image.width * image.height)
  let found = false
  for (const face of faces) {
    if (!face.person || face.person.length !== person.length) continue
    found = true
    for (let i = 0; i < person.length; i++) if (face.person[i] > person[i]) person[i] = face.person[i]
  }
  return found ? person : null
}

export function paintBackdrop(image: Bitmap, person: Uint8Array | null, hex: string | null): Bitmap {
  if (!hex || !person || person.length !== image.width * image.height) return image
  const ink = hexBytes(hex)
  const rgba = image.rgba.slice()
  for (let i = 0; i < person.length; i++) {
    const keep = person[i] / 255
    rgba[i * 4] = Math.round(image.rgba[i * 4] * keep + ink.r * (1 - keep))
    rgba[i * 4 + 1] = Math.round(image.rgba[i * 4 + 1] * keep + ink.g * (1 - keep))
    rgba[i * 4 + 2] = Math.round(image.rgba[i * 4 + 2] * keep + ink.b * (1 - keep))
  }
  return { width: image.width, height: image.height, rgba }
}

function applyPersonBlur(image: Bitmap, faces: { person: Uint8Array | null }[], amount: number): Bitmap {
  if (amount <= 0) return image
  const person = new Uint8Array(image.width * image.height)
  let found = false
  for (const face of faces) {
    if (!face.person || face.person.length !== person.length) continue
    found = true
    for (let i = 0; i < person.length; i++) if (face.person[i] > person[i]) person[i] = face.person[i]
  }
  if (!found) return image
  const soft = gaussian(image, blurSigma(image.width, image.height, amount))
  const rgba = image.rgba.slice()
  for (let i = 0; i < person.length; i++) {
    const sharp = rgbOf(image.rgba, i)
    const blurred = rgbOf(soft, i)
    const mixed = compositeBackground(sharp, blurred, person[i], amount)
    rgba[i * 4] = Math.round(mixed.r * 255)
    rgba[i * 4 + 1] = Math.round(mixed.g * 255)
    rgba[i * 4 + 2] = Math.round(mixed.b * 255)
  }
  return { width: image.width, height: image.height, rgba }
}

function paintStickers(image: Bitmap, faces: { points: Point[] }[], stickers: Sticker[]) {
  for (const sticker of clipStickers(stickers)) {
    const index = sticker.face === "all" ? 0 : sticker.face
    const points = faces[index]?.points
    if (!points) continue
    const pose = stickerPose(points, sticker)
    for (let y = Math.floor(pose.y - pose.size); y <= pose.y + pose.size; y++) {
      for (let x = Math.floor(pose.x - pose.size); x <= pose.x + pose.size; x++) {
        if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue
        const dx = x + 0.5 - pose.x
        const dy = y + 0.5 - pose.y
        const unit = pose.size * 0.92
        const localX = (dx * Math.cos(-pose.rotation) - dy * Math.sin(-pose.rotation)) / unit
        const localY = (dx * Math.sin(-pose.rotation) + dy * Math.cos(-pose.rotation)) / unit
        if (!stickerContains(sticker.kind, localX, localY)) continue
        const ink = stickerShade(sticker.kind, localX, localY)
        const at = (y * image.width + x) * 4
        image.rgba[at] = ink.r
        image.rgba[at + 1] = ink.g
        image.rgba[at + 2] = ink.b
      }
    }
  }
}

function paintTexts(image: Bitmap, texts: TextLayer[]) {
  const layers = clipTexts(texts).filter((text) => text.body.length > 0)
  if (layers.length === 0) return
  if (typeof OffscreenCanvas !== "undefined") {
    paintSystemText(image, layers)
    return
  }
  for (const text of layers) {
    if (text.body.length === 0) continue
    const box = textBox(image.width, image.height, text)
    const ink = hexBytes(text.hex)
    const scale = box.fontPx / 7
    const dark = { r: 28, g: 36, b: 48 }
    for (let i = 0; i < text.body.length; i++) {
      const glyph = GLYPHS[text.body[i]] ?? BLOCK
      const originX = box.cx + (i - (text.body.length - 1) / 2) * 6 * scale
      glyph.forEach((row, gy) => {
        for (let gx = 0; gx < row.length; gx++) {
          if (row[gx] !== "1") continue
          const x = Math.round(originX + (gx - 2) * scale)
          const y = Math.round(box.cy + (gy - 3) * scale)
          if (text.shadow) stamp(image, x + Math.max(1, Math.round(scale)), y + Math.max(1, Math.round(scale)), dark)
          if (text.outline) {
            stamp(image, x - 1, y, dark)
            stamp(image, x + 1, y, dark)
            stamp(image, x, y - 1, dark)
            stamp(image, x, y + 1, dark)
          }
        }
      })
      glyph.forEach((row, gy) => {
        for (let gx = 0; gx < row.length; gx++) {
          if (row[gx] !== "1") continue
          const x = Math.round(originX + (gx - 2) * scale)
          const y = Math.round(box.cy + (gy - 3) * scale)
          stamp(image, x, y, ink)
        }
      })
    }
  }
}

function paintSystemText(image: Bitmap, texts: TextLayer[]) {
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext("2d")
  if (!context) return
  context.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0)
  const family = typeof document === "undefined" ? "sans-serif" : getComputedStyle(document.body).fontFamily
  context.textAlign = "center"
  context.textBaseline = "middle"
  for (const text of texts) {
    const box = textBox(image.width, image.height, text)
    const chosen = text.font ? fontNamed(text.font) : family
    context.font = `${box.fontPx}px ${chosen}`
    context.save()
    if (text.shadow) {
      context.shadowColor = "rgba(28, 36, 48, 0.65)"
      context.shadowBlur = box.fontPx * 0.18
      context.shadowOffsetY = box.fontPx * 0.12
    }
    if (text.outline) {
      context.lineWidth = Math.max(2, box.fontPx * 0.14)
      context.strokeStyle = "#1c2430"
      context.lineJoin = "round"
      context.strokeText(text.body, box.cx, box.cy)
    }
    context.fillStyle = text.hex
    context.fillText(text.body, box.cx, box.cy)
    context.restore()
  }
  image.rgba.set(context.getImageData(0, 0, image.width, image.height).data)
}

function stamp(image: Bitmap, x: number, y: number, ink: { r: number; g: number; b: number }) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return
  const at = (y * image.width + x) * 4
  image.rgba[at] = ink.r
  image.rgba[at + 1] = ink.g
  image.rgba[at + 2] = ink.b
}

const BLOCK = ["11111", "10001", "10001", "10001", "10001", "10001", "11111"]

const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
}

function fontNamed(id: string): string {
  if (typeof document === "undefined") return "sans-serif"
  const named = getComputedStyle(document.documentElement).getPropertyValue(`--font-${id}`).trim()
  return named || "sans-serif"
}

export function stickerContains(kind: StickerKind, x: number, y: number): boolean {
  const extra = stickerCovers(kind, x, y)
  if (extra !== null) return extra
  if (kind === "flower") return Math.hypot(x, y) < 0.35 || Math.hypot(x - 0.45, y) < 0.28 || Math.hypot(x + 0.45, y) < 0.28 || Math.hypot(x, y - 0.45) < 0.28 || Math.hypot(x, y + 0.45) < 0.28
  if (kind === "moon") return Math.hypot(x, y) < 0.7 && Math.hypot(x - 0.35, y - 0.1) > 0.55
  if (kind === "sun") return Math.hypot(x, y) < 0.35 || (Math.abs(x) < 0.08 && Math.abs(y) < 0.9) || (Math.abs(y) < 0.08 && Math.abs(x) < 0.9)
  if (kind === "cloud") return Math.hypot(x, y) < 0.35 || Math.hypot(x - 0.35, y + 0.05) < 0.28 || Math.hypot(x + 0.35, y + 0.05) < 0.28
  if (kind === "spark") return Math.abs(x) < 0.08 || Math.abs(y) < 0.08 || Math.abs(Math.abs(x) - Math.abs(y)) < 0.08
  if (kind === "diamond") return Math.abs(x) + Math.abs(y) < 0.8
  if (kind === "drop") return y > -0.2 ? Math.hypot(x, y) < 0.45 : Math.abs(x) < 0.45 * (1 - Math.abs(y))
  if (kind === "leaf") return Math.abs(x) < 0.35 * (1 - Math.abs(y)) && Math.abs(y) < 0.8
  if (kind === "bolt") return x > -0.2 && x < 0.35 && y > -0.8 && y < 0.8 && (y > 0 ? x < 0.15 : x > -0.15)
  if (kind === "ring") { const d = Math.hypot(x, y); return d > 0.35 && d < 0.6 }
  if (kind === "bow") return (Math.abs(x) > 0.15 && Math.abs(x) + Math.abs(y) < 0.7) || (Math.abs(x) < 0.12 && Math.abs(y) < 0.2)
  if (kind === "crown") return y > -0.2 && y < 0.35 && Math.abs(x) < 0.7 && (Math.abs(x) < 0.15 || y > 0)
  if (kind === "music") return (Math.abs(x + 0.2) < 0.16 && Math.abs(y) < 0.55) || Math.hypot(x + 0.2, y - 0.4) < 0.22 || Math.hypot(x - 0.25, y - 0.15) < 0.22
  if (kind === "balloon") return Math.hypot(x, y + 0.1) < 0.45 || (Math.abs(x) < 0.04 && y > 0.3 && y < 0.8)
  if (kind === "camera") return Math.abs(x) < 0.55 && Math.abs(y) < 0.35
  if (kind === "lips") return Math.abs(y) < 0.22 * (1 - Math.abs(x)) && Math.abs(x) < 0.8
  if (kind === "cat") return Math.hypot(x, y) < 0.4 || (y < -0.2 && Math.abs(Math.abs(x) - 0.25) < 0.15 && y > -0.7)
  if (kind === "heart") {
    const yy = -y * 0.9 + 0.15
    const a = x * x + yy * yy - 1
    return a * a * a - x * x * yy * yy * yy <= 0
  }
  if (kind === "star") return pointInPolygon(x, y, starPoints())
  const lens = Math.hypot(Math.abs(x) - 0.45, y)
  const bridge = Math.abs(y) < 0.08 && Math.abs(x) < 0.45
  return (lens > 0.28 && lens < 0.48) || bridge
}

function starPoints(): Point[] {
  const points: Point[] = []
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 1 : 0.4
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius })
  }
  return points
}

function pointInPolygon(x: number, y: number, polygon: Point[]): boolean {
  let hit = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j]
    const b = polygon[i]
    const crosses = a.y > y !== b.y > y
    if (!crosses) continue
    const xAt = ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    if (x < xAt) hit = !hit
  }
  return hit
}

function gaussian(image: Bitmap, sigma: number): Uint8ClampedArray {
  if (sigma < 0.5) return image.rgba.slice()
  const radius = Math.max(1, Math.ceil(sigma * 3))
  const kernel = new Float32Array(radius * 2 + 1)
  for (let i = -radius; i <= radius; i++) kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma))
  const horizontal = new Float32Array(image.width * image.height * 3)
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      let weight = 0
      const acc = [0, 0, 0]
      for (let k = -radius; k <= radius; k++) {
        const sx = Math.min(image.width - 1, Math.max(0, x + k))
        const w = kernel[k + radius]
        const at = (y * image.width + sx) * 4
        acc[0] += image.rgba[at] * w
        acc[1] += image.rgba[at + 1] * w
        acc[2] += image.rgba[at + 2] * w
        weight += w
      }
      const slot = (y * image.width + x) * 3
      horizontal[slot] = acc[0] / weight
      horizontal[slot + 1] = acc[1] / weight
      horizontal[slot + 2] = acc[2] / weight
    }
  }
  const out = image.rgba.slice()
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      let weight = 0
      const acc = [0, 0, 0]
      for (let k = -radius; k <= radius; k++) {
        const sy = Math.min(image.height - 1, Math.max(0, y + k))
        const w = kernel[k + radius]
        const slot = (sy * image.width + x) * 3
        acc[0] += horizontal[slot] * w
        acc[1] += horizontal[slot + 1] * w
        acc[2] += horizontal[slot + 2] * w
        weight += w
      }
      const at = (y * image.width + x) * 4
      out[at] = Math.round(acc[0] / weight)
      out[at + 1] = Math.round(acc[1] / weight)
      out[at + 2] = Math.round(acc[2] / weight)
    }
  }
  return out
}

function rgbOf(rgba: Uint8ClampedArray, index: number): Rgb {
  return { r: rgba[index * 4] / 255, g: rgba[index * 4 + 1] / 255, b: rgba[index * 4 + 2] / 255 }
}

function hexBytes(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace("#", "")
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}
