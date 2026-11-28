import { FILTER_ASSETS } from "./filter-assets"
import { hueShift } from "./finish"
import { applyLut, type Lut } from "./lut"
import { luma, type Rgb } from "./skin"

export type Bitmap = { width: number; height: number; rgba: Uint8ClampedArray }

export const FILTER_CATEGORIES = [
  ["popular", "ยอดนิยม"],
  ["skin", "ผิวสวย"],
  ["portrait", "พอร์เทรต"],
  ["korea", "เกาหลี"],
  ["japan", "ญี่ปุ่น"],
  ["film", "ฟิล์ม"],
  ["vintage", "วินเทจ"],
  ["food", "อาหาร"],
  ["view", "วิว"],
  ["sky", "ท้องฟ้า"],
  ["night", "กลางคืน"],
  ["neon", "นีออน"],
  ["mono", "ขาวดำ"],
  ["warm", "อบอุ่น"],
  ["cool", "เย็น"],
  ["pastel", "พาสเทล"],
  ["cinema", "ซีนีมาติก"],
] as const

export type FilterCategory = (typeof FILTER_CATEGORIES)[number][0]

export type FilterDef = {
  id: string
  name: string
  category: FilterCategory
  hue: number
  sat: number
  contrast: number
  temp: number
  fade: number
  vignette: number
  grain: number
  mono: number
  bloom: number
  split: number
  halation: number
  leak: number
  protectSkin: boolean
  lut: string | null
}

export const FAVORITE_KEY = "studio-filter-favs-v1"
export const RECENT_KEY = "studio-filter-recent-v1"
export const DEFAULT_FILTER_AMOUNT = 80

const lutCache = new Map<string, Lut>()

export function rememberLut(id: string, lut: Lut | null): void {
  if (lut) lutCache.set(id, lut)
}

export function cachedLut(id: string): Lut | null {
  return lutCache.get(id) ?? null
}

export function cubeFile(id: string): string | null {
  return FILTER_ASSETS.find((item) => item.id === id)?.file ?? null
}

export function filterById(id: string): FilterDef | null {
  return FILTER_LIBRARY.find((item) => item.id === id) ?? null
}

export function categoryLabel(id: string): string {
  return FILTER_CATEGORIES.find((item) => item[0] === id)?.[1] ?? id
}

export function filtersMatching(query: string, category: string | null, favorites: string[] | null, recent: string[] | null): FilterDef[] {
  const needle = query.trim().toLowerCase()
  return FILTER_LIBRARY.filter((item) => {
    if (category && item.category !== category) return false
    if (favorites && !favorites.includes(item.id)) return false
    if (recent && !recent.includes(item.id)) return false
    if (!needle) return true
    return item.name.toLowerCase().includes(needle) || categoryLabel(item.category).includes(needle)
  })
}

export function toggleFavorite(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
}

export function pushRecent(ids: string[], id: string): string[] {
  return [id, ...ids.filter((item) => item !== id)].slice(0, 12)
}

export function readIdList(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === "string")
  } catch {
    return []
  }
}

export function applyFilter(image: Bitmap, id: string, amount: number, skin: Uint8Array | null): Bitmap {
  const filter = filterById(id)
  const rgba = new Uint8ClampedArray(image.rgba)
  if (!filter || amount <= 0) return { width: image.width, height: image.height, rgba }
  const graded = new Uint8ClampedArray(rgba)
  if (!neutral(filter)) {
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const at = (y * image.width + x) * 4
        const next = gradeAt((rgba[at] ?? 0) / 255, (rgba[at + 1] ?? 0) / 255, (rgba[at + 2] ?? 0) / 255, x, y, image.width, image.height, filter)
        graded[at] = byte(next.r)
        graded[at + 1] = byte(next.g)
        graded[at + 2] = byte(next.b)
      }
    }
  }
  const blurred = filter.bloom > 0 ? box(graded, image.width, image.height) : null
  const lut = filter.lut ? lutCache.get(filter.lut) : undefined
  const colored = lut ? applyLut({ width: image.width, height: image.height, rgba: graded }, lut).rgba : graded
  const strength = Math.min(1, amount / 100)
  for (let i = 0; i < image.width * image.height; i++) {
    const at = i * 4
    let r = (colored[at] ?? 0) / 255
    let g = (colored[at + 1] ?? 0) / 255
    let b = (colored[at + 2] ?? 0) / 255
    if (blurred && filter.bloom > 0) {
      const y = luma({ r, g, b })
      const glow = Math.max(0, y - 0.62) * (filter.bloom / 100)
      r += ((blurred[at] ?? 0) / 255 - r) * glow
      g += ((blurred[at + 1] ?? 0) / 255 - g) * glow
      b += ((blurred[at + 2] ?? 0) / 255 - b) * glow
    }
    let mix = strength
    const cover = skin && skin.length === image.width * image.height ? (skin[i] ?? 0) / 255 : 0
    if (filter.protectSkin && cover > 0) mix *= 1 - 0.68 * cover
    rgba[at] = byte((rgba[at] / 255) * (1 - mix) + clamp(r) * mix)
    rgba[at + 1] = byte((rgba[at + 1] / 255) * (1 - mix) + clamp(g) * mix)
    rgba[at + 2] = byte((rgba[at + 2] / 255) * (1 - mix) + clamp(b) * mix)
  }
  return { width: image.width, height: image.height, rgba }
}

export function fitLong(image: Bitmap, edge: number): Bitmap {
  const long = Math.max(image.width, image.height)
  if (long <= edge) return image
  const scale = edge / long
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const sy = Math.min(image.height - 1, Math.floor(((y + 0.5) * image.height) / height))
    for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor(((x + 0.5) * image.width) / width))
      const from = (sy * image.width + sx) * 4
      const to = (y * width + x) * 4
      rgba[to] = image.rgba[from]
      rgba[to + 1] = image.rgba[from + 1]
      rgba[to + 2] = image.rgba[from + 2]
      rgba[to + 3] = image.rgba[from + 3]
    }
  }
  return { width, height, rgba }
}

function neutral(filter: FilterDef): boolean {
  return filter.hue === 0 && filter.sat === 0 && filter.contrast === 0 && filter.temp === 0 && filter.fade === 0 && filter.vignette === 0 && filter.grain === 0 && filter.mono === 0 && filter.bloom === 0 && filter.split === 0 && filter.halation === 0 && filter.leak === 0
}

function gradeAt(r0: number, g0: number, b0: number, x: number, y: number, width: number, height: number, filter: FilterDef): Rgb {
  const contrast = 1 + filter.contrast / 100
  let r = (r0 - 0.5) * contrast + 0.5
  let g = (g0 - 0.5) * contrast + 0.5
  let b = (b0 - 0.5) * contrast + 0.5
  r += (filter.temp / 100) * 0.14
  b -= (filter.temp / 100) * 0.14
  const yLuma = luma({ r, g, b })
  const sat = 1 + filter.sat / 100
  r = yLuma + (r - yLuma) * sat
  g = yLuma + (g - yLuma) * sat
  b = yLuma + (b - yLuma) * sat
  const fade = (filter.fade / 100) * 0.22
  r += (1 - yLuma) * fade
  g += (1 - yLuma) * fade
  b += (1 - yLuma) * fade
  if (filter.split > 0) {
    const shadow = (1 - yLuma) * (1 - yLuma) * (filter.split / 100)
    const high = yLuma * yLuma * (filter.split / 100)
    r += (0.15 - r) * shadow * 0.35 + (0.72 - r) * high * 0.28
    g += (0.38 - g) * shadow * 0.28 + (0.4 - g) * high * 0.22
    b += (0.48 - b) * shadow * 0.4 + (0.22 - b) * high * 0.3
  }
  if (filter.hue !== 0) {
    const shifted = hueShift({ r, g, b }, filter.hue)
    r = shifted.r
    g = shifted.g
    b = shifted.b
  }
  if (filter.mono > 0) {
    const gray = luma({ r, g, b })
    const t = filter.mono / 100
    r += (gray - r) * t
    g += (gray - g) * t
    b += (gray - b) * t
  }
  if (filter.vignette > 0) {
    const dx = x / Math.max(1, width - 1) - 0.5
    const dy = y / Math.max(1, height - 1) - 0.5
    const falloff = Math.min(1, (dx * dx + dy * dy) / 0.32)
    const dark = falloff * (filter.vignette / 100) * 0.55
    r *= 1 - dark
    g *= 1 - dark
    b *= 1 - dark
  }
  if (filter.grain > 0) {
    const n = grainUnit(x, y) * (filter.grain / 100) * 0.08
    r += n
    g += n
    b += n
  }
  if (filter.halation > 0 && yLuma > 0.62) {
    r += (yLuma - 0.62) * (filter.halation / 100) * 0.45
  }
  if (filter.leak > 0) {
    const u = x / Math.max(1, width - 1)
    const v = y / Math.max(1, height - 1)
    const glow = Math.exp(-((u - 0.08) ** 2 + (v - 0.12) ** 2) * 10) * (filter.leak / 100)
    r += (0.95 - r) * glow
    g += (0.45 - g) * glow * 0.7
    b += (0.2 - b) * glow * 0.5
  }
  return { r: clamp(r), g: clamp(g), b: clamp(b) }
}

function grainUnit(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return (n - Math.floor(n)) * 2 - 1
}

function box(rgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0
      let g = 0
      let b = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = Math.min(width - 1, Math.max(0, x + dx))
          const py = Math.min(height - 1, Math.max(0, y + dy))
          const at = (py * width + px) * 4
          r += rgba[at]
          g += rgba[at + 1]
          b += rgba[at + 2]
          count += 1
        }
      }
      const at = (y * width + x) * 4
      out[at] = r / count
      out[at + 1] = g / count
      out[at + 2] = b / count
      out[at + 3] = rgba[at + 3]
    }
  }
  return out
}

function byte(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(Math.min(1, Math.max(0, value)) * 255)
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

type Row = [string, string, FilterCategory, number, number, number, number, number, number, number, number, number, number, number, number]

function row(entry: Row, protect: boolean, lut: string | null): FilterDef {
  return {
    id: entry[0],
    name: entry[1],
    category: entry[2],
    hue: entry[3],
    sat: entry[4],
    contrast: entry[5],
    temp: entry[6],
    fade: entry[7],
    vignette: entry[8],
    grain: entry[9],
    mono: entry[10],
    bloom: entry[11],
    split: entry[12],
    halation: entry[13],
    leak: entry[14],
    protectSkin: protect,
    lut,
  }
}

const PARAMETRIC: Row[] = [
  ["clear-pop", "ชัดสด", "popular", 2, 18, 12, 4, 0, 6, 0, 0, 0, 0, 0, 0],
  ["soft-day", "นุ่มละมุน", "popular", 4, -4, -8, 8, 10, 10, 4, 0, 8, 0, 0, 0],
  ["fresh", "สดใส", "popular", 0, 22, 8, 2, 0, 0, 0, 0, 0, 0, 0, 0],
  ["bright-skin", "ผิวสว่าง", "popular", 2, -6, 4, 6, 4, 0, 0, 0, 6, 0, 0, 0],
  ["classic", "คลาสสิก", "popular", -2, 6, 10, 2, 0, 16, 6, 0, 0, 8, 0, 0],
  ["window-light", "ซอฟต์ไลท์", "popular", 6, -2, -4, 10, 8, 8, 0, 0, 12, 0, 4, 0],
  ["clean", "ใสสะอาด", "popular", 0, 4, 6, 0, 2, 0, 0, 0, 0, 0, 0, 0],
  ["morning", "ละมุนเช้า", "popular", 8, 2, -6, 14, 12, 6, 2, 0, 10, 0, 0, 0],
  ["milk", "ผิวน้ำนม", "skin", 6, -12, -4, 10, 8, 0, 0, 0, 10, 0, 0, 0],
  ["pink-skin", "ผิวชมพู", "skin", 10, -6, 0, 8, 4, 0, 0, 0, 6, 0, 0, 0],
  ["porcelain", "พอร์ซเลน", "skin", 2, -16, 2, 4, 6, 4, 0, 0, 8, 0, 0, 0],
  ["smooth-glow", "เนียนนวล", "skin", 4, -8, -8, 6, 10, 0, 0, 0, 14, 0, 6, 0],
  ["warm-skin", "ผิวอุ่น", "skin", 6, -4, 0, 18, 4, 0, 0, 0, 4, 0, 0, 0],
  ["cool-skin", "ผิวเย็น", "skin", -4, -8, 2, -8, 4, 0, 0, 0, 4, 0, 0, 0],
  ["blush-skin", "แก้มชมพู", "skin", 12, 4, 0, 6, 2, 0, 0, 0, 6, 0, 0, 0],
  ["cream", "ผิวครีม", "skin", 8, -10, -2, 12, 8, 6, 0, 0, 8, 0, 0, 0],
  ["soft-port", "พอร์ตนุ่ม", "portrait", 4, -2, -4, 8, 6, 12, 4, 0, 10, 0, 4, 0],
  ["studio-light", "ไฟสตูดิโอ", "portrait", 0, 4, 8, 2, 0, 8, 0, 0, 6, 0, 0, 0],
  ["window-port", "แสงหน้าต่าง", "portrait", 6, 0, -2, 12, 8, 4, 0, 0, 12, 0, 6, 0],
  ["light-retouch", "รีทัชบาง", "portrait", 2, -4, 2, 4, 2, 0, 0, 0, 4, 0, 0, 0],
  ["natural-port", "พอร์ตธรรมชาติ", "portrait", 2, 6, 4, 4, 0, 6, 2, 0, 0, 0, 0, 0],
  ["thin-shadow", "เงาบาง", "portrait", -2, -2, 6, 0, 0, 22, 4, 0, 0, 10, 0, 0],
  ["seoul", "โซลนุ่ม", "korea", 8, -8, -10, 6, 14, 4, 2, 0, 12, 0, 0, 0],
  ["iju", "ไอจู", "korea", 6, -4, -6, 4, 10, 0, 0, 0, 16, 0, 8, 0],
  ["k-glow", "ผิวโกลว์", "korea", 4, -6, -2, 8, 6, 0, 0, 0, 18, 0, 10, 0],
  ["seoul-pastel", "พาสเทลโซล", "korea", 10, -10, -8, 4, 16, 0, 0, 8, 8, 0, 0, 0],
  ["clear-kr", "ใสแบบเกาหลี", "korea", 2, -2, 2, 2, 8, 0, 0, 0, 6, 0, 0, 0],
  ["soft-pink", "ชมพูอ่อน", "korea", 14, -4, -4, 6, 8, 0, 0, 0, 8, 0, 0, 0],
  ["kyoto", "เกียวโตเช้า", "japan", 4, -6, -4, 6, 12, 8, 6, 0, 6, 0, 0, 0],
  ["jp-film", "ฟิล์มญี่ปุ่น", "japan", -2, -8, 4, 2, 8, 14, 12, 0, 0, 6, 8, 0],
  ["sakura", "ซากุระ", "japan", 12, -6, -6, 8, 10, 4, 2, 0, 8, 0, 0, 0],
  ["tokyo-cool", "โตเกียวเย็น", "japan", -8, 4, 8, -10, 0, 10, 4, 0, 0, 12, 0, 0],
  ["green-tea", "ชาเขียว", "japan", -6, -4, 2, -2, 6, 6, 4, 0, 4, 0, 0, 0],
  ["jp-soft", "นุ่มญี่ปุ่น", "japan", 4, -8, -8, 4, 14, 6, 4, 0, 10, 0, 4, 0],
  ["film-fade", "ฟิล์มเฟด", "film", -4, -10, -4, 4, 16, 12, 14, 8, 0, 8, 10, 0],
  ["soft-grain", "เกรนนุ่ม", "film", 2, -4, 2, 2, 6, 8, 22, 0, 0, 0, 12, 0],
  ["halation", "ฮาเลชัน", "film", 4, 2, 6, 6, 0, 8, 8, 0, 8, 0, 28, 0],
  ["light-leak", "แสงรั่ว", "film", 8, -2, -2, 10, 8, 6, 8, 0, 6, 0, 8, 36],
  ["warm-film", "ฟิล์มอุ่น", "film", 6, -2, 4, 16, 6, 10, 12, 0, 0, 8, 8, 0],
  ["cool-film", "ฟิล์มเย็น", "film", -8, -4, 4, -12, 6, 12, 12, 0, 0, 10, 6, 0],
  ["film-contrast", "คอนทราสต์ฟิล์ม", "film", 0, 4, 18, 2, 0, 18, 10, 0, 0, 14, 0, 0],
  ["lifted-black", "เฟดเงา", "film", 2, -8, -6, 4, 20, 8, 8, 6, 0, 0, 6, 0],
  ["sepia", "วินเทจซีเปีย", "vintage", 8, -16, 6, 18, 8, 24, 16, 28, 0, 0, 0, 12],
  ["old-print", "ภาพเก่า", "vintage", 4, -20, -4, 12, 18, 28, 18, 18, 0, 0, 0, 18],
  ["faded", "ซีดจาง", "vintage", 0, -14, -10, 4, 22, 10, 8, 20, 0, 0, 0, 0],
  ["old-vignette", "ขอบมืดเก่า", "vintage", 6, -8, 4, 8, 6, 40, 12, 10, 0, 6, 0, 8],
  ["tan", "น้ำตาลอ่อน", "vintage", 10, -6, 2, 16, 8, 12, 8, 12, 0, 0, 0, 0],
  ["retro", "ย้อนยุค", "vintage", -4, -12, 8, 6, 10, 20, 16, 8, 0, 12, 8, 10],
  ["warm-dish", "อาหารอุ่น", "food", 8, 16, 8, 16, 0, 4, 0, 0, 0, 0, 0, 0],
  ["fresh-food", "สดอาหาร", "food", 2, 24, 10, 6, 0, 0, 0, 0, 0, 0, 0, 0],
  ["dessert", "ขนมหวาน", "food", 12, 8, -2, 10, 6, 0, 0, 0, 8, 0, 0, 0],
  ["coffee", "กาแฟ", "food", 10, -4, 8, 18, 4, 16, 6, 8, 0, 6, 0, 0],
  ["cafe-cool", "ร้านเย็น", "food", -4, 8, 4, -4, 2, 6, 2, 0, 0, 0, 0, 0],
  ["plate", "สีจัดจาน", "food", 0, 28, 12, 4, 0, 0, 0, 0, 0, 0, 0, 0],
  ["clear-view", "วิวใส", "view", -2, 14, 10, 0, 0, 4, 0, 0, 0, 0, 0, 0],
  ["green-forest", "ป่าเขียว", "view", -8, 10, 6, -4, 0, 8, 2, 0, 0, 8, 0, 0],
  ["sea", "ทะเล", "view", -6, 12, 8, -8, 0, 6, 0, 0, 4, 6, 0, 0],
  ["mountain", "ภูเขา", "view", -2, 6, 12, -2, 0, 14, 2, 0, 0, 10, 0, 0],
  ["field", "ทุ่งนา", "view", 4, 8, 4, 8, 2, 6, 0, 0, 0, 0, 0, 0],
  ["city-morning", "เมืองเช้า", "view", 2, 6, 8, 6, 4, 8, 2, 0, 6, 0, 0, 0],
  ["blue-sky", "ท้องฟ้าคราม", "sky", -8, 16, 8, -10, 0, 0, 0, 0, 0, 0, 0, 0],
  ["golden-sky", "ทองท้องฟ้า", "sky", 8, 8, 4, 20, 2, 8, 0, 0, 6, 0, 4, 0],
  ["sunset", "พระอาทิตย์ตก", "sky", 14, 6, 6, 22, 0, 12, 0, 0, 8, 8, 10, 0],
  ["soft-cloud", "เมฆนุ่ม", "sky", 2, -8, -6, 4, 12, 4, 0, 6, 10, 0, 0, 0],
  ["night", "กลางคืน", "night", -6, 4, 12, -12, 0, 18, 6, 0, 0, 16, 0, 0],
  ["city-lights", "ไฟเมือง", "night", 2, 10, 10, -4, 0, 12, 4, 0, 8, 8, 6, 0],
  ["violet-neon", "นีออนม่วง", "night", 16, 12, 8, -6, 0, 10, 4, 0, 6, 14, 0, 0],
  ["wet-street", "ถนนเปียก", "night", -4, 6, 14, -8, 0, 16, 8, 0, 4, 18, 0, 0],
  ["quiet-night", "ดึกสงบ", "night", -8, -8, 4, -10, 6, 20, 4, 10, 0, 8, 0, 0],
  ["pink-neon", "นีออนชมพู", "neon", 18, 18, 8, 4, 0, 6, 2, 0, 8, 12, 0, 0],
  ["cyber", "ไซเบอร์", "neon", -10, 16, 14, -8, 0, 8, 4, 0, 4, 22, 0, 0],
  ["violet-light", "แสงม่วง", "neon", 20, 10, 6, -2, 0, 8, 2, 0, 10, 8, 0, 0],
  ["sign", "ป้ายไฟ", "neon", 6, 22, 16, 0, 0, 4, 2, 0, 6, 10, 0, 0],
  ["soft-mono", "ขาวดำนุ่ม", "mono", 0, -40, -6, 0, 8, 8, 6, 100, 0, 0, 0, 0],
  ["silver", "เงิน", "mono", 0, -20, 4, -4, 4, 10, 8, 88, 0, 0, 0, 0],
  ["hard-mono", "คอนทราสต์ขาวดำ", "mono", 0, -30, 22, 0, 0, 16, 10, 100, 0, 12, 0, 0],
  ["sepia-mono", "ซีเปียโมโน", "mono", 8, -28, 6, 14, 6, 14, 10, 70, 0, 0, 0, 0],
  ["fade-mono", "เฟดขาวดำ", "mono", 0, -24, -8, 0, 16, 8, 8, 92, 0, 0, 0, 0],
  ["newsprint", "ข่าว", "mono", 0, -18, 16, 0, 2, 6, 20, 100, 0, 8, 0, 0],
  ["gold", "อุ่นทอง", "warm", 8, 6, 4, 24, 2, 8, 0, 0, 4, 0, 0, 0],
  ["afternoon", "แดดบ่าย", "warm", 6, 8, 6, 18, 0, 6, 0, 0, 6, 0, 4, 0],
  ["candle", "เทียน", "warm", 12, -4, 2, 22, 6, 20, 4, 0, 10, 0, 12, 8],
  ["sand", "ทราย", "warm", 10, -6, 0, 16, 8, 8, 4, 6, 0, 0, 0, 0],
  ["warm-soft", "อบอุ่นนุ่ม", "warm", 6, -2, -6, 14, 10, 6, 2, 0, 8, 0, 0, 0],
  ["pale-orange", "ส้มอ่อน", "warm", 14, 4, 2, 16, 4, 4, 0, 0, 4, 0, 0, 0],
  ["cool-blue", "เย็นฟ้า", "cool", -8, 6, 4, -18, 0, 6, 0, 0, 0, 0, 0, 0],
  ["fog", "หมอก", "cool", -4, -12, -10, -6, 18, 8, 2, 8, 8, 0, 0, 0],
  ["ice", "น้ำแข็ง", "cool", -10, 2, 8, -16, 2, 4, 0, 0, 4, 6, 0, 0],
  ["shade", "ร่มเงา", "cool", -6, -4, 2, -12, 6, 14, 2, 0, 0, 4, 0, 0],
  ["soft-blue", "น้ำเงินนุ่ม", "cool", -8, -2, -4, -10, 8, 6, 0, 0, 6, 0, 0, 0],
  ["dawn", "เช้ามืด", "cool", -4, -6, 4, -8, 8, 16, 4, 6, 0, 10, 0, 0],
  ["pastel-pink", "พาสเทลชมพู", "pastel", 12, -8, -8, 6, 14, 0, 0, 6, 8, 0, 0, 0],
  ["mint", "มิ้นต์", "pastel", -8, -6, -6, -4, 12, 0, 0, 4, 6, 0, 0, 0],
  ["lavender", "ลาเวนเดอร์", "pastel", 16, -10, -6, -2, 12, 0, 0, 8, 8, 0, 0, 0],
  ["peach", "พีช", "pastel", 10, -4, -4, 12, 10, 0, 0, 0, 8, 0, 0, 0],
  ["baby-blue", "เบบี้บลู", "pastel", -6, -8, -8, -6, 14, 0, 0, 6, 8, 0, 0, 0],
  ["cream-pastel", "ครีมพาสเทล", "pastel", 6, -12, -6, 8, 16, 4, 0, 8, 6, 0, 0, 0],
  ["teal-shadow", "ทีลเงา", "cinema", -2, 4, 12, -2, 0, 18, 6, 0, 0, 36, 0, 0],
  ["drama", "หนังดราม่า", "cinema", 2, -4, 16, 4, 0, 26, 8, 6, 0, 22, 6, 0],
  ["bleach-look", "ซีดหนัง", "cinema", 0, -18, 14, 2, 4, 12, 8, 22, 0, 16, 0, 0],
  ["green-shadow", "เงาเขียว", "cinema", -8, 2, 10, -6, 0, 16, 6, 0, 0, 28, 0, 0],
  ["theater", "โรงหนัง", "cinema", 4, 6, 14, 6, 0, 22, 8, 0, 4, 20, 8, 0],
  ["trailer", "ตัวอย่างหนัง", "cinema", 2, 12, 16, 4, 0, 14, 4, 0, 6, 24, 4, 0],
  ["noir", "นัวร์", "cinema", 0, -16, 20, -4, 0, 30, 12, 64, 0, 18, 0, 0],
  ["wild", "ไวลด์", "cinema", 6, 8, 12, 8, 0, 16, 10, 0, 0, 18, 8, 6],
]

const protect = new Set<FilterCategory>(["popular", "skin", "portrait", "korea", "japan", "pastel"])

export const FILTER_LIBRARY: FilterDef[] = [
  ...PARAMETRIC.map((entry) => row(entry, protect.has(entry[2]), null)),
  ...FILTER_ASSETS.map((asset) =>
    row(
      [asset.id, asset.name, asset.category as FilterCategory, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      protect.has(asset.category as FilterCategory) || asset.category === "portrait" || asset.category === "skin",
      asset.id,
    ),
  ),
]
