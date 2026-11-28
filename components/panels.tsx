"use client"

import { useState, type ReactNode } from "react"
import type { Preset } from "../lib/recipe"
import type { LookId } from "../lib/looks"
import { BORDERS } from "../lib/border"
import { FILTERS, identityCurve, identityFinish } from "../lib/finish"
import { LUTS } from "../lib/lut"
import { HAIR_PRESETS } from "../lib/hair"
import { identityFaceAdjust, STICKER_KINDS, type ColorBands, type FaceAdjust, type Finish, type Recipe, type Sticker, type StickerKind, type TextLayer } from "../lib/types"
import { FilterBrowser } from "./filter-browser"

export type SliderPhase = "drag" | "commit"

type PanelsProps = {
  recipe: Recipe
  target: number | "all"
  faceCount: number
  faceTools: boolean
  headline: string | null
  notice: string | null
  blurBlocked: boolean
  presets: Preset[]
  onTarget: (target: number | "all") => void
  onLook: (look: LookId) => void
  onSkin: (key: keyof FaceAdjust["skin"], value: number, phase: SliderPhase) => void
  onShape: (key: keyof FaceAdjust["shape"], value: number, phase: SliderPhase) => void
  onPaint: (key: "lip" | "blush" | "shadow", amount: number, phase: SliderPhase) => void
  onPaintHex: (key: "lip" | "blush" | "shadow", hex: string) => void
  onUnitMakeup: (key: "liner" | "brow" | "teeth" | "eyeBright", value: number, phase: SliderPhase) => void
  onLight: (key: keyof Recipe["light"], value: number, phase: SliderPhase) => void
  onBlur: (value: number, phase: SliderPhase) => void
  onFinish: (key: keyof Finish, value: number, phase: SliderPhase) => void
  onFilter: (finish: Finish) => void
  onId: (ratioW: number, ratioH: number) => void
  onBackdrop: (hex: string | null) => void
  onTurn: () => void
  onFlip: () => void
  onCrop: (crop: Recipe["frame"]["crop"]) => void
  onAddText: (body: string) => void
  onText: (id: string, patch: Partial<TextLayer>, phase: SliderPhase) => void
  onRemoveText: (id: string) => void
  onAddSticker: (kind: StickerKind) => void
  onSticker: (id: string, patch: Partial<Sticker>, phase: SliderPhase) => void
  onRemoveSticker: (id: string) => void
  onSavePreset: (name: string) => void
  onApplyPreset: (preset: Preset) => void
  tool: "pick" | "heal" | "push" | "shrink" | "expand"
  onTool: (tool: "pick" | "heal" | "push" | "shrink" | "expand") => void
  brushSize: number
  brushStrength: number
  onBrushSize: (value: number) => void
  onBrushStrength: (value: number) => void
  protectBackground: boolean
  onProtect: (value: boolean) => void
  onTab: (tab: (typeof TABS)[number]) => void
  onHair: (hex: string, amount: number, phase: SliderPhase) => void
  onBorder: (id: string | null) => void
  onLut: (id: string | null) => void
  onCube: (text: string) => void
  onCurve: (channel: "all" | "r" | "g" | "b", index: number, value: number, phase: SliderPhase) => void
  onBand: (key: keyof ColorBands, part: "hue" | "sat" | "light", value: number, phase: SliderPhase) => void
  onClear: () => void
  onPhoto: (file: File) => void
  onCollage: (files: File[], layout: "2" | "3" | "4" | "6") => void
  onSheet: () => void
  onFont: (id: string) => void
  preview: { id: string | null; image: { width: number; height: number; rgba: Uint8ClampedArray } | null }
  onLibrary: (id: string, amount: number) => void
  onLibraryAmount: (amount: number, phase: SliderPhase) => void
}

const TABS = ["ลุค", "ผิว", "รูปหน้า", "เมคอัพ", "ฟิลเตอร์", "ปรับแสง", "ฉากหลัง", "ข้อความ", "สติกเกอร์", "กรอบ", "ครอป"] as const

const ICONS: Record<(typeof TABS)[number], string> = {
  ลุค: "M4 12h16M8 6h8M7 18h10",
  ผิว: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
  รูปหน้า: "M8 6c0 8 2 12 4 12s4-4 4-12",
  เมคอัพ: "M6 14c2-4 10-4 12 0",
  ฟิลเตอร์: "M4 6h16M7 12h10M10 18h4",
  ปรับแสง: "M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  ฉากหลัง: "M4 16l5-5 4 4 2-2 5 5",
  ข้อความ: "M6 18V6h12M9 18V9",
  สติกเกอร์: "M12 16s6-3.5 6-7a3.5 3.5 0 0 0-6-2 3.5 3.5 0 0 0-6 2c0 3.5 6 7 6 7",
  กรอบ: "M5 5h14v14H5z",
  ครอป: "M7 3v14h14M3 7h14",
}

export function Panels(props: PanelsProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("ลุค")
  const face = props.recipe.faces[props.target === "all" ? 0 : props.target] ?? identityFaceAdjust()
  const locked = !props.faceTools
  return (
    <section className="flex h-[44dvh] min-h-0 shrink-0 flex-col border-t border-[#c5d0da] bg-[#f7fafc] md:h-full md:border-l md:border-t-0">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {props.notice ? (
          <p className="text-sm text-[#9c3d55]" role="status">
            {props.notice}
          </p>
        ) : null}
        {props.headline ? <p className="text-sm leading-6 text-[#415062]">{props.headline}</p> : null}
        {props.faceCount > 0 ? (
          <div className="flex flex-wrap gap-2">
            <FaceChip active={props.target === "all"} onClick={() => props.onTarget("all")}>
              ทุกหน้า
            </FaceChip>
            {Array.from({ length: props.faceCount }, (_, index) => (
              <FaceChip key={index} active={props.target === index} onClick={() => props.onTarget(index)}>
                หน้า {index + 1}
              </FaceChip>
            ))}
          </div>
        ) : null}
        {tab === "ลุค" ? <Looks {...props} /> : null}
        {tab === "ผิว" ? (
          <fieldset disabled={locked} className="space-y-3 disabled:opacity-50">
            <Slider label="ความเนียน" min={0} max={100} value={face.skin.smooth} onChange={(value, phase) => props.onSkin("smooth", value, phase)} />
            <Slider label="เท็กซ์เจอร์" min={0} max={100} value={face.skin.texture} onChange={(value, phase) => props.onSkin("texture", value, phase)} />
            <Slider label="ผิวสม่ำเสมอ" min={0} max={100} value={face.skin.even} onChange={(value, phase) => props.onSkin("even", value, phase)} />
            <Slider label="ผิวขาว" min={0} max={100} value={face.skin.whiten ?? 0} onChange={(value, phase) => props.onSkin("whiten", value, phase)} />
          </fieldset>
        ) : null}
        {tab === "รูปหน้า" ? <ShapePanel face={face} locked={locked} {...props} /> : null}
        {tab === "เมคอัพ" ? <Makeup face={face} locked={locked} {...props} /> : null}
        {tab === "ฟิลเตอร์" ? <FinishPanel {...props} /> : null}
        {tab === "ปรับแสง" ? <LightPanel {...props} /> : null}
        {tab === "ฉากหลัง" ? <BackdropPanel {...props} /> : null}
        {tab === "ข้อความ" ? <TextPanel {...props} /> : null}
        {tab === "สติกเกอร์" ? <StickerPanel {...props} /> : null}
        {tab === "กรอบ" ? <BorderPanel {...props} /> : null}
        {tab === "ครอป" ? <CropPanel {...props} /> : null}
      </div>
      <div className="sticky bottom-0 flex gap-1 overflow-x-auto border-t border-[#c5d0da] bg-[#f7fafc] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:flex-wrap">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            className={`flex shrink-0 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55] ${tab === name ? "bg-[#1c2430] text-white" : "text-[#415062] hover:bg-[#e7edf2]"}`}
            onClick={() => {
              setTab(name)
              props.onTab(name)
            }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d={ICONS[name]} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {name}
          </button>
        ))}
      </div>
    </section>
  )
}

function Looks(props: PanelsProps) {
  const [name, setName] = useState("")
  const looks = [
    ["off", "ปิด"],
    ["natural", "ธรรมชาติ"],
    ["studio", "สตูดิโอ"],
    ["glam", "ชัด"],
  ] as const
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {looks.map(([id, label]) => (
          <button key={id} type="button" className={chip} onClick={() => props.onLook(id)}>
            {label}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          props.onSavePreset(name.trim())
          setName("")
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          ชื่อลุค
          <input
            name="preset"
            value={name}
            maxLength={24}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            className={field}
          />
        </label>
        <button type="submit" className={`${chip} self-end`}>
          บันทึกลุค
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {props.presets.map((preset) => (
          <button key={preset.name} type="button" className={chip} onClick={() => props.onApplyPreset(preset)}>
            {preset.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Makeup({ face, locked, ...props }: PanelsProps & { face: FaceAdjust; locked: boolean }) {
  return (
    <fieldset disabled={locked} className="space-y-3 disabled:opacity-50">
      <Paint label="ลิป" amount={face.makeup.lip.amount} hex={face.makeup.lip.hex} onAmount={(value, phase) => props.onPaint("lip", value, phase)} onHex={(hex) => props.onPaintHex("lip", hex)} />
      <Paint label="แก้ม" amount={face.makeup.blush.amount} hex={face.makeup.blush.hex} onAmount={(value, phase) => props.onPaint("blush", value, phase)} onHex={(hex) => props.onPaintHex("blush", hex)} />
      <Paint label="อายแชโดว์" amount={face.makeup.shadow.amount} hex={face.makeup.shadow.hex} onAmount={(value, phase) => props.onPaint("shadow", value, phase)} onHex={(hex) => props.onPaintHex("shadow", hex)} />
      <Slider label="อายไลเนอร์" min={0} max={100} value={face.makeup.liner} onChange={(value, phase) => props.onUnitMakeup("liner", value, phase)} />
      <Slider label="คิ้ว" min={0} max={100} value={face.makeup.brow} onChange={(value, phase) => props.onUnitMakeup("brow", value, phase)} />
      <Slider label="ฟันขาว" min={0} max={100} value={face.makeup.teeth} onChange={(value, phase) => props.onUnitMakeup("teeth", value, phase)} />
      <Slider label="ตาใส" min={0} max={100} value={face.makeup.eyeBright} onChange={(value, phase) => props.onUnitMakeup("eyeBright", value, phase)} />
      <div className="flex flex-wrap gap-2">
        {HAIR_PRESETS.map((preset) => (
          <button key={preset.id} type="button" className={props.recipe.hair?.hex === preset.hex ? chipOn : chip} onClick={() => props.onHair(preset.hex, props.recipe.hair?.amount ?? 70, "commit")}>
            {preset.label}
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between text-sm">
        สีผม
        <input
          type="color"
          value={props.recipe.hair?.hex ?? "#6b3a22"}
          aria-label="สีผม"
          onChange={(event) => props.onHair(event.target.value, props.recipe.hair?.amount ?? 70, "commit")}
        />
      </label>
      <Slider label="ปริมาณสีผม" min={0} max={100} value={props.recipe.hair?.amount ?? 0} onChange={(value, phase) => props.onHair(props.recipe.hair?.hex ?? "#6b3a22", value, phase)} />
    </fieldset>
  )
}

const BANDS = [
  ["red", "แดง"],
  ["yellow", "เหลือง"],
  ["green", "เขียว"],
  ["cyan", "ฟ้าอมเขียว"],
  ["blue", "น้ำเงิน"],
  ["magenta", "ม่วง"],
] as const

function FinishPanel(props: PanelsProps) {
  const finish = props.recipe.finish ?? identityFinish()
  const [channel, setChannel] = useState<"all" | "r" | "g" | "b">("all")
  const [band, setBand] = useState<(typeof BANDS)[number][0]>("red")
  const curve = (channel === "all" ? finish.curves?.r : finish.curves?.[channel]) ?? identityCurve()
  const adjust = finish.bands?.[band] ?? { hue: 0, sat: 0, light: 0 }
  return (
    <div className="space-y-3">
      <FilterBrowser preview={props.preview} selected={props.recipe.filter ?? null} onPick={props.onLibrary} onAmount={props.onLibraryAmount} />
      <p className="text-sm text-[#415062]">ปรับเอง</p>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button key={filter.id} type="button" className={chip} onClick={() => props.onFilter(filter.finish)}>
            {filter.label}
          </button>
        ))}
      </div>
      <Slider label="เฉดสี" min={-50} max={50} value={finish.hue} onChange={(value, phase) => props.onFinish("hue", value, phase)} />
      <Slider label="ชัดเฉพาะจุด" min={0} max={100} value={finish.clarity} onChange={(value, phase) => props.onFinish("clarity", value, phase)} />
      <Slider label="คม" min={0} max={100} value={finish.sharpen} onChange={(value, phase) => props.onFinish("sharpen", value, phase)} />
      <Slider label="ขอบมืด" min={0} max={100} value={finish.vignette} onChange={(value, phase) => props.onFinish("vignette", value, phase)} />
      <Slider label="เกรน" min={0} max={100} value={finish.grain} onChange={(value, phase) => props.onFinish("grain", value, phase)} />
      <Slider label="ขาวดำ" min={0} max={100} value={finish.mono} onChange={(value, phase) => props.onFinish("mono", value, phase)} />
      <p className="text-sm text-[#415062]">เส้นโค้ง</p>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "ทั้งหมด"],
            ["r", "แดง"],
            ["g", "เขียว"],
            ["b", "น้ำเงิน"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={channel === id ? chipOn : chip} onClick={() => setChannel(id)}>
            {label}
          </button>
        ))}
      </div>
      {["เงา", "กลางต่ำ", "กลาง", "กลางสูง", "สว่าง"].map((label, index) => (
        <Slider key={label} label={label} min={0} max={100} value={curve[index]} onChange={(value, phase) => props.onCurve(channel, index, value, phase)} />
      ))}
      <p className="text-sm text-[#415062]">สีแยกช่วง</p>
      <div className="flex flex-wrap gap-2">
        {BANDS.map(([id, label]) => (
          <button key={id} type="button" className={band === id ? chipOn : chip} onClick={() => setBand(id)}>
            {label}
          </button>
        ))}
      </div>
      <Slider label="เฉดช่วง" min={-50} max={50} value={adjust.hue} onChange={(value, phase) => props.onBand(band, "hue", value, phase)} />
      <Slider label="อิ่มตัว" min={-50} max={50} value={adjust.sat} onChange={(value, phase) => props.onBand(band, "sat", value, phase)} />
      <Slider label="สว่างช่วง" min={-50} max={50} value={adjust.light} onChange={(value, phase) => props.onBand(band, "light", value, phase)} />
      <div className="flex flex-wrap gap-2">
        {LUTS.map((lut) => (
          <button key={lut.id} type="button" className={chip} onClick={() => props.onLut(lut.id === "plain" ? null : lut.id)}>
            {lut.label}
          </button>
        ))}
      </div>
      <label className={chip}>
        นำเข้า LUT
        <input
          type="file"
          accept=".cube,text/plain"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (!file) return
            void file.text().then((text) => props.onCube(text))
          }}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip} onClick={() => props.onId(1, 1)}>
          1:1
        </button>
        <button type="button" className={chip} onClick={() => props.onId(2, 3)}>
          2:3
        </button>
        <button type="button" className={chip} onClick={() => props.onId(3, 4)}>
          3:4
        </button>
      </div>
    </div>
  )
}

function ShapePanel({ face, locked, ...props }: PanelsProps & { face: FaceAdjust; locked: boolean }) {
  return (
    <fieldset disabled={locked} className="space-y-3 disabled:opacity-50">
      <Slider label="ตา" min={-50} max={50} value={face.shape.eye} onChange={(value, phase) => props.onShape("eye", value, phase)} />
      <Slider label="กราม" min={-50} max={50} value={face.shape.jaw} onChange={(value, phase) => props.onShape("jaw", value, phase)} />
      <Slider label="แก้ม" min={-50} max={50} value={face.shape.cheek} onChange={(value, phase) => props.onShape("cheek", value, phase)} />
      <Slider label="คาง" min={-50} max={50} value={face.shape.chin} onChange={(value, phase) => props.onShape("chin", value, phase)} />
      <Slider label="หน้าผาก" min={-50} max={50} value={face.shape.forehead} onChange={(value, phase) => props.onShape("forehead", value, phase)} />
      <Slider label="จมูก" min={-50} max={50} value={face.shape.nose} onChange={(value, phase) => props.onShape("nose", value, phase)} />
      <Slider label="ปาก" min={-50} max={50} value={face.shape.lip} onChange={(value, phase) => props.onShape("lip", value, phase)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={props.tool === "heal" ? chipOn : chip} onClick={() => props.onTool(props.tool === "heal" ? "pick" : "heal")}>
          แตะเพื่อลบจุด
        </button>
        {(["push", "shrink", "expand"] as const).map((mode) => (
          <button key={mode} type="button" className={props.tool === mode ? chipOn : chip} onClick={() => props.onTool(props.tool === mode ? "pick" : mode)}>
            {{ push: "ดัน", shrink: "หุบ", expand: "ขยาย" }[mode]}
          </button>
        ))}
      </div>
      <Slider label="ขนาดแปรง" min={1} max={28} value={props.brushSize} onChange={(value) => props.onBrushSize(value)} />
      <Slider label="น้ำหนัก" min={20} max={100} value={props.brushStrength} onChange={(value) => props.onBrushStrength(value)} />
      <button type="button" className={props.protectBackground ? chipOn : chip} aria-pressed={props.protectBackground} onClick={() => props.onProtect(!props.protectBackground)}>
        ปกป้องฉากหลัง
      </button>
      <p className="text-sm text-[#415062]">แตะบนรูปเพื่อลบจุดหรือปัดรูปร่าง วงกลมบนรูปคือขนาดแปรง และไม่ถูกบันทึกตอนส่งออก</p>
    </fieldset>
  )
}

function LightPanel(props: PanelsProps) {
  return (
    <div className="space-y-3">
      <Slider label="แสง" min={-50} max={50} value={props.recipe.light.exposure} onChange={(value, phase) => props.onLight("exposure", value, phase)} />
      <Slider label="คอนทราสต์" min={-50} max={50} value={props.recipe.light.contrast} onChange={(value, phase) => props.onLight("contrast", value, phase)} />
      <Slider label="อุ่น" min={-50} max={50} value={props.recipe.light.warmth} onChange={(value, phase) => props.onLight("warmth", value, phase)} />
      <Slider label="สีสด" min={-50} max={50} value={props.recipe.light.saturation} onChange={(value, phase) => props.onLight("saturation", value, phase)} />
    </div>
  )
}

function BackdropPanel(props: PanelsProps) {
  return (
    <div className="space-y-3">
      <Slider label="เบลอฉาก" min={0} max={100} value={props.recipe.backgroundBlur} onChange={(value, phase) => props.onBlur(value, phase)} />
      {props.blurBlocked ? <p className="text-sm text-[#9c3d55]">เบลอฉากใช้ไม่ได้ในรูปนี้</p> : null}
      <label className="flex items-center justify-between text-sm">
        สีฉาก
        <input type="color" defaultValue={props.recipe.backgroundHex ?? "#e7edf2"} aria-label="สีฉาก" onChange={(event) => props.onBackdrop(event.target.value)} />
      </label>
      <button type="button" className={chip} onClick={() => props.onBackdrop(null)}>
        ล้างสีฉาก
      </button>
      <button type="button" className={chip} onClick={props.onClear}>
        พื้นโปร่ง
      </button>
      <label className={chip}>
        รูปฉาก
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) props.onPhoto(file)
          }}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {(["2", "3", "4", "6"] as const).map((layout) => (
          <label key={layout} className={chip}>
            คอลลาจ {layout}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])]
                event.target.value = ""
                if (files.length > 0) props.onCollage(files, layout)
              }}
            />
          </label>
        ))}
        <button type="button" className={chip} onClick={props.onSheet}>
          แผ่นรูปติดบัตร
        </button>
      </div>
    </div>
  )
}

function TextPanel(props: PanelsProps) {
  const [body, setBody] = useState("")
  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!body.trim()) return
          props.onAddText(body.trim())
          setBody("")
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          ข้อความ
          <input name="text" value={body} autoComplete="off" onChange={(event) => setBody(event.target.value)} className={field} />
        </label>
        <button type="submit" className={`${chip} self-end`}>
          ใส่ข้อความ
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {[
          ["sans", "โนโต"],
          ["serif", "เซริฟ"],
          ["sarabun", "สารบรรณ"],
          ["kanit", "คณิต"],
          ["prompt", "พร้อมต์"],
          ["mitr", "มิตร"],
        ].map(([id, label]) => (
          <button key={id} type="button" className={chip} onClick={() => props.onFont(id)}>
            {label}
          </button>
        ))}
      </div>
      {props.recipe.texts.map((text) => (
        <div key={text.id} className="space-y-2 rounded-2xl bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm">{text.body}</p>
            <button type="button" className={quiet} onClick={() => props.onRemoveText(text.id)}>
              ลบ
            </button>
          </div>
          <Slider label="ขนาด" min={0} max={50} value={text.size} onChange={(value, phase) => props.onText(text.id, { size: value }, phase)} />
          <Slider label="แนวนอน" min={-50} max={50} value={text.x} onChange={(value, phase) => props.onText(text.id, { x: value }, phase)} />
          <Slider label="แนวตั้ง" min={-50} max={50} value={text.y} onChange={(value, phase) => props.onText(text.id, { y: value }, phase)} />
          <label className="flex items-center justify-between text-sm">
            สี
            <input type="color" value={text.hex} aria-label={`สีข้อความ ${text.body}`} onChange={(event) => props.onText(text.id, { hex: event.target.value }, "commit")} />
          </label>
          <div className="flex gap-2">
            <button type="button" className={text.outline ? chipOn : chip} onClick={() => props.onText(text.id, { outline: !text.outline }, "commit")}>
              เส้นขอบ
            </button>
            <button type="button" className={text.shadow ? chipOn : chip} onClick={() => props.onText(text.id, { shadow: !text.shadow }, "commit")}>
              เงา
            </button>
          </div>
          <p className="text-sm text-[#415062]">ลากข้อความบนรูปได้</p>
        </div>
      ))}
    </div>
  )
}

const STICKER_LABELS: Record<(typeof STICKER_KINDS)[number], string> = {
  heart: "หัวใจ",
  star: "ดาว",
  glasses: "แว่น",
  flower: "ดอก",
  moon: "จันทร์",
  sun: "อาทิตย์",
  cloud: "เมฆ",
  spark: "ประกาย",
  diamond: "เพชร",
  drop: "หยด",
  leaf: "ใบไม้",
  bolt: "สายฟ้า",
  ring: "วง",
  bow: "โบ",
  crown: "มงกุฎ",
  music: "โน้ต",
  balloon: "ลูกโป่ง",
  camera: "กล้อง",
  lips: "ปาก",
  cat: "แมว",
  ears: "หูแมว",
  blushmark: "แต้มแก้ม",
  hearts: "หัวใจคู่",
  sparkles: "วิ้ง",
  ribbon: "ริบบิ้น",
  butterfly: "ผีเสื้อ",
  cherry: "เชอร์รี่",
  bunny: "กระต่าย",
  halo: "ฮาโล",
  rose: "กุหลาบ",
  lipstick: "ลิปสติก",
  pearl: "ไข่มุก",
  candy: "ลูกอม",
  bear: "หมี",
  wing: "ปีก",
  confetti: "คอนเฟตติ",
  tiara: "มงกุฎเล็ก",
  wink: "วิงค์",
  strawberry: "สตรอว์เบอร์รี",
  clover: "โคลเวอร์",
}

function StickerPanel(props: PanelsProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#415062]">แตะสติกเกอร์บนรูปแล้วลาก จุดขาวคือย่อขยาย จุดบนคือหมุน</p>
      <div className="flex flex-wrap gap-2">
        {STICKER_KINDS.map((kind) => (
          <button key={kind} type="button" className={chip} onClick={() => props.onAddSticker(kind)}>
            {STICKER_LABELS[kind]}
          </button>
        ))}
      </div>
      {props.recipe.stickers.map((sticker, index) => (
        <div key={sticker.id} className="space-y-2 rounded-2xl bg-white p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm">สติกเกอร์ {index + 1}</p>
            <button type="button" className={quiet} onClick={() => props.onRemoveSticker(sticker.id)}>
              ลบ
            </button>
          </div>
          <label className="block text-sm">
            จุดยึด
            <select className={field} value={sticker.anchor} onChange={(event) => props.onSticker(sticker.id, { anchor: event.target.value as Sticker["anchor"] }, "commit")}>
              <option value="forehead">หน้าผาก</option>
              <option value="nose">จมูก</option>
              <option value="chin">คาง</option>
              <option value="leftCheek">แก้มซ้าย</option>
              <option value="rightCheek">แก้มขวา</option>
            </select>
          </label>
          <Slider label="ขนาดสติกเกอร์" min={0} max={100} value={sticker.scale} onChange={(value, phase) => props.onSticker(sticker.id, { scale: value }, phase)} />
        </div>
      ))}
    </div>
  )
}

function BorderPanel(props: PanelsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={chip} onClick={() => props.onBorder(null)}>
        ไม่มีกรอบ
      </button>
      {BORDERS.map((border) => (
        <button key={border.id} type="button" className={props.recipe.border === border.id ? chipOn : chip} onClick={() => props.onBorder(border.id)}>
          {border.label}
        </button>
      ))}
    </div>
  )
}

function CropPanel(props: PanelsProps) {
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button type="button" className={chip} onClick={props.onTurn}>
          หมุน
        </button>
        <button type="button" className={chip} onClick={props.onFlip}>
          พลิก
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip} onClick={() => props.onId(1, 1)}>
          1:1
        </button>
        <button type="button" className={chip} onClick={() => props.onId(2, 3)}>
          2:3
        </button>
        <button type="button" className={chip} onClick={() => props.onId(3, 4)}>
          3:4
        </button>
      </div>
      <CropFields
        key={`${props.recipe.frame.turns}-${String(props.recipe.frame.flipX)}-${JSON.stringify(props.recipe.frame.crop)}`}
        frame={props.recipe.frame}
        onCrop={props.onCrop}
      />
    </div>
  )
}


function CropFields({ frame, onCrop }: { frame: Recipe["frame"]; onCrop: (crop: Recipe["frame"]["crop"]) => void }) {
  const [x, setX] = useState(frame.crop ? String(Math.round(frame.crop.x * 100)) : "0")
  const [y, setY] = useState(frame.crop ? String(Math.round(frame.crop.y * 100)) : "0")
  const [w, setW] = useState(frame.crop ? String(Math.round(frame.crop.w * 100)) : "100")
  const [h, setH] = useState(frame.crop ? String(Math.round(frame.crop.h * 100)) : "100")
  function commit() {
    const width = Number(w)
    const height = Number(h)
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      onCrop(null)
      return
    }
    onCrop({
      x: Math.min(1, Math.max(0, Number(x) / 100)),
      y: Math.min(1, Math.max(0, Number(y) / 100)),
      w: Math.min(1, width / 100),
      h: Math.min(1, height / 100),
    })
  }
  return (
    <div className="grid grid-cols-4 gap-2 text-sm" onBlur={commit}>
      <NumberField label="ซ้าย" value={x} onChange={setX} />
      <NumberField label="บน" value={y} onChange={setY} />
      <NumberField label="กว้าง" value={w} onChange={setW} />
      <NumberField label="สูง" value={h} onChange={setH} />
    </div>
  )
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      {label}
      <input inputMode="numeric" autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} className={field} />
    </label>
  )
}

function Paint({
  label,
  amount,
  hex,
  onAmount,
  onHex,
}: {
  label: string
  amount: number
  hex: string
  onAmount: (value: number, phase: SliderPhase) => void
  onHex: (hex: string) => void
}) {
  return (
    <div className="space-y-1">
      <Slider label={label} min={0} max={100} value={amount} onChange={onAmount} />
      <label className="flex items-center justify-between text-sm">
        สี{label}
        <input type="color" value={hex} aria-label={`สี${label}`} onChange={(event) => onHex(event.target.value)} />
      </label>
    </div>
  )
}

function Slider({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  value: number
  onChange: (value: number, phase: SliderPhase) => void
}) {
  const [hot, setHot] = useState(false)
  const [live, setLive] = useState<number | null>(null)
  const shown = live ?? value
  const span = max - min || 1
  const pct = ((shown - min) / span) * 100
  return (
    <label className="relative block text-sm">
      <span className="flex justify-between">
        {label}
        <span className="tabular-nums text-[#415062]">{shown}</span>
      </span>
      {hot ? (
        <span
          className="pointer-events-none absolute top-4 z-10 -translate-x-1/2 rounded-full bg-[#9c3d55] px-2 py-0.5 text-xs text-white"
          style={{ left: `${pct}%` }}
        >
          {shown}
        </span>
      ) : null}
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={shown}
        aria-valuetext={String(shown)}
        className="mt-1 w-full accent-[#9c3d55]"
        onPointerDown={() => setHot(true)}
        onInput={(event) => {
          const next = Number(event.currentTarget.value)
          setLive(next)
          onChange(next, "drag")
        }}
        onPointerUp={(event) => {
          setHot(false)
          setLive(null)
          onChange(Number(event.currentTarget.value), "commit")
        }}
        onKeyUp={(event) => {
          setLive(null)
          onChange(Number(event.currentTarget.value), "commit")
        }}
        onBlur={() => {
          setHot(false)
          setLive(null)
        }}
      />
    </label>
  )
}

function FaceChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} className={active ? chipOn : chip} onClick={onClick}>
      {children}
    </button>
  )
}

const chip = "rounded-full border border-[#c5d0da] bg-white px-3 py-2 text-sm hover:border-[#9c3d55] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55]"
const chipOn = "rounded-full bg-[#9c3d55] px-3 py-2 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430]"
const quiet = "text-sm text-[#9c3d55] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55]"
const field = "mt-1 w-full rounded-xl border border-[#c5d0da] bg-white px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9c3d55]"
