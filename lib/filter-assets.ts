export type FilterAsset = {
  id: string
  file: string
  name: string
  category: string
  license: "CC0-1.0" | "CC-BY-4.0"
  source: string
  credit: string
  original: string
}

const DAEDAL = "https://github.com/luciansofronie/daedal-downloads/releases/tag/packs-v1"
const SLAY = "https://github.com/slaycamera/luts"

export const FILTER_ASSETS: FilterAsset[] = [
  { id: "ivory", file: "ivory.cube", name: "งาช้าง", category: "skin", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_01_Ivory" },
  { id: "golden-hour", file: "golden-hour.cube", name: "ชั่วโมงทอง", category: "sky", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_02_Golden_Hour" },
  { id: "pastel-bloom", file: "pastel-bloom.cube", name: "พาสเทลบาน", category: "pastel", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_03_Pastel_Bloom" },
  { id: "soft-matte", file: "soft-matte.cube", name: "ด้านนุ่ม", category: "portrait", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_04_Soft_Matte" },
  { id: "champagne", file: "champagne.cube", name: "แชมเปญ", category: "skin", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_05_Champagne" },
  { id: "romance", file: "romance.cube", name: "โรแมนซ์", category: "portrait", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_06_Romance" },
  { id: "clean-airy", file: "clean-airy.cube", name: "โปร่งใส", category: "popular", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_07_Clean_Airy" },
  { id: "evening-glow", file: "evening-glow.cube", name: "แสงเย็นวัน", category: "warm", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_08_Evening_Glow" },
  { id: "natural-skin", file: "natural-skin.cube", name: "ผิวธรรมชาติ", category: "skin", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_09_Natural_Skin" },
  { id: "elegant", file: "elegant.cube", name: "คมสง่า", category: "cinema", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_10_Elegant_Contrast" },
  { id: "reception", file: "reception.cube", name: "งานเย็น", category: "food", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_11_Golden_Reception" },
  { id: "moody-wedding", file: "moody-wedding.cube", name: "มู้ดงาน", category: "portrait", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_12_Moody_Wedding" },
  { id: "day-250", file: "day-250.cube", name: "เดย์ไลท์", category: "film", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_01_Stock_250D" },
  { id: "tungsten-500", file: "tungsten-500.cube", name: "ไฟทังสเตน", category: "film", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_02_Stock_500T" },
  { id: "portrait-400", file: "portrait-400.cube", name: "ฟิล์มพอร์ต", category: "portrait", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_03_Portrait_400" },
  { id: "reversal", file: "reversal.cube", name: "สไลด์", category: "film", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_04_Reversal_100" },
  { id: "expired", file: "expired.cube", name: "ฟิล์มหมดอายุ", category: "vintage", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_05_Expired" },
  { id: "home-movie", file: "home-movie.cube", name: "หนังบ้าน", category: "vintage", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_06_Home_Movie" },
  { id: "mono-silver", file: "mono-silver.cube", name: "เงินนวล", category: "mono", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_07_Mono_Silver" },
  { id: "mono-contrast", file: "mono-contrast.cube", name: "ขาวดำจัด", category: "mono", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_08_Mono_Contrast" },
  { id: "teal-orange", file: "teal-orange.cube", name: "ทีลส้ม", category: "cinema", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_01_Teal_Orange" },
  { id: "blockbuster", file: "blockbuster.cube", name: "โรงใหญ่", category: "cinema", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_02_Blockbuster" },
  { id: "nordic", file: "nordic.cube", name: "นอร์ดิก", category: "cool", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_03_Nordic" },
  { id: "desert", file: "desert.cube", name: "ทะเลทราย", category: "warm", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_04_Desert" },
  { id: "moody", file: "moody.cube", name: "มู้ดซีเนมา", category: "cinema", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_05_Moody" },
  { id: "bleach", file: "bleach.cube", name: "บลีช", category: "cinema", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_06_Bleach_Bypass" },
  { id: "night-city", file: "night-city.cube", name: "เมืองกลางคืน", category: "night", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_07_Night_City" },
  { id: "forest", file: "forest.cube", name: "ป่าทึบ", category: "view", license: "CC0-1.0", source: DAEDAL, credit: "DAEDAL", original: "DAEDAL_08_Forest" },
  { id: "slay-amber", file: "slay-amber.cube", name: "อำพัน", category: "warm", license: "CC-BY-4.0", source: SLAY, credit: "slay", original: "slay-01-amber" },
  { id: "slay-fade", file: "slay-fade.cube", name: "เฟดสเลย์", category: "film", license: "CC-BY-4.0", source: SLAY, credit: "slay", original: "slay-02-fade" },
  { id: "slay-neon", file: "slay-neon.cube", name: "นีออนสเลย์", category: "neon", license: "CC-BY-4.0", source: SLAY, credit: "slay", original: "slay-03-neon" },
  { id: "slay-film", file: "slay-film.cube", name: "ฟิล์มสเลย์", category: "film", license: "CC-BY-4.0", source: SLAY, credit: "slay", original: "slay-04-film" },
  { id: "slay-portrait", file: "slay-portrait.cube", name: "พอร์ตสเลย์", category: "portrait", license: "CC-BY-4.0", source: SLAY, credit: "slay", original: "slay-05-portrait" },
]
