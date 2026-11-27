"use client"

import { useState, type ReactNode } from "react"
import type { Preset } from "../lib/recipe"
import type { LookId } from "../lib/looks"
import { FILTERS, identityFinish } from "../lib/finish"
import { identityFaceAdjust, type FaceAdjust, type Finish, type Recipe, type Sticker, type StickerKind, type TextLayer } from "../lib/types"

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
}

const TABS = ["ลุค", "ผิว", "รูปหน้า", "เมคอัพ", "แสงและฉาก", "ฟิลเตอร์"] as const

export function Panels(props: PanelsProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("ลุค")
  const face = props.recipe.faces[props.target === "all" ? 0 : props.target] ?? identityFaceAdjust()
  const locked = !props.faceTools
  return (
    <section className="flex max-h-[52vh] flex-col border-t border-[#c5d0da] bg-[#f7fafc] md:max-h-none md:border-l md:border-t-0">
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
          </fieldset>
        ) : null}
        {tab === "รูปหน้า" ? (
          <fieldset disabled={locked} className="space-y-3 disabled:opacity-50">
            <Slider label="ตา" min={-50} max={50} value={face.shape.eye} onChange={(value, phase) => props.onShape("eye", value, phase)} />
            <Slider label="กราม" min={-50} max={50} value={face.shape.jaw} onChange={(value, phase) => props.onShape("jaw", value, phase)} />
            <Slider label="แก้ม" min={-50} max={50} value={face.shape.cheek} onChange={(value, phase) => props.onShape("cheek", value, phase)} />
            <Slider label="คาง" min={-50} max={50} value={face.shape.chin} onChange={(value, phase) => props.onShape("chin", value, phase)} />
            <Slider label="หน้าผาก" min={-50} max={50} value={face.shape.forehead} onChange={(value, phase) => props.onShape("forehead", value, phase)} />
            <Slider label="จมูก" min={-50} max={50} value={face.shape.nose} onChange={(value, phase) => props.onShape("nose", value, phase)} />
            <Slider label="ปาก" min={-50} max={50} value={face.shape.lip} onChange={(value, phase) => props.onShape("lip", value, phase)} />
          </fieldset>
        ) : null}
        {tab === "เมคอัพ" ? <Makeup face={face} locked={locked} {...props} /> : null}
        {tab === "แสงและฉาก" ? <Scene {...props} /> : null}
        {tab === "ฟิลเตอร์" ? <FinishPanel {...props} /> : null}
      </div>
      <div className="sticky bottom-0 flex gap-1 overflow-x-auto border-t border-[#c5d0da] bg-[#f7fafc] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            className={`shrink-0 rounded-xl px-2 py-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55] ${tab === name ? "bg-[#1c2430] text-white" : "text-[#415062] hover:bg-[#e7edf2]"}`}
            onClick={() => setTab(name)}
          >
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
    </fieldset>
  )
}

function FinishPanel(props: PanelsProps) {
  const finish = props.recipe.finish ?? identityFinish()
  return (
    <div className="space-y-3">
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

function Scene(props: PanelsProps) {
  const [body, setBody] = useState("")
  return (
    <div className="space-y-4">
      <Slider label="แสง" min={-50} max={50} value={props.recipe.light.exposure} onChange={(value, phase) => props.onLight("exposure", value, phase)} />
      <Slider label="คอนทราสต์" min={-50} max={50} value={props.recipe.light.contrast} onChange={(value, phase) => props.onLight("contrast", value, phase)} />
      <Slider label="อุ่น" min={-50} max={50} value={props.recipe.light.warmth} onChange={(value, phase) => props.onLight("warmth", value, phase)} />
      <Slider label="สีสด" min={-50} max={50} value={props.recipe.light.saturation} onChange={(value, phase) => props.onLight("saturation", value, phase)} />
      <Slider label="เบลอฉาก" min={0} max={100} value={props.recipe.backgroundBlur} onChange={(value, phase) => props.onBlur(value, phase)} />
      {props.blurBlocked ? <p className="text-sm text-[#9c3d55]">เบลอฉากใช้ไม่ได้ในรูปนี้</p> : null}
      <label className="flex items-center justify-between text-sm">
        สีฉาก
        <input type="color" defaultValue={props.recipe.backgroundHex ?? "#e7edf2"} aria-label="สีฉาก" onChange={(event) => props.onBackdrop(event.target.value)} />
      </label>
      <button type="button" className={chip} onClick={() => props.onBackdrop(null)}>
        ล้างสีฉาก
      </button>
      <div className="flex gap-2">
        <button type="button" className={chip} onClick={props.onTurn}>
          หมุน
        </button>
        <button type="button" className={chip} onClick={props.onFlip}>
          พลิก
        </button>
      </div>
      <CropFields
        key={`${props.recipe.frame.turns}-${String(props.recipe.frame.flipX)}-${JSON.stringify(props.recipe.frame.crop)}`}
        frame={props.recipe.frame}
        onCrop={props.onCrop}
      />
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
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip} onClick={() => props.onAddSticker("heart")}>
          หัวใจ
        </button>
        <button type="button" className={chip} onClick={() => props.onAddSticker("star")}>
          ดาว
        </button>
        <button type="button" className={chip} onClick={() => props.onAddSticker("glasses")}>
          แว่น
        </button>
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
            <select
              className={field}
              value={sticker.anchor}
              onChange={(event) => props.onSticker(sticker.id, { anchor: event.target.value as Sticker["anchor"] }, "commit")}
            >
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
  return (
    <label className="block text-sm">
      <span className="flex justify-between">
        {label}
        <span className="tabular-nums text-[#415062]">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        className="mt-1 w-full accent-[#9c3d55]"
        onInput={(event) => onChange(Number(event.currentTarget.value), "drag")}
        onPointerUp={(event) => onChange(Number(event.currentTarget.value), "commit")}
        onKeyUp={(event) => onChange(Number(event.currentTarget.value), "commit")}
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
