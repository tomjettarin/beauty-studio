"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { encodeInBrowser } from "../lib/encode-browser"
import { frameImage, renderCpu, type Image, type RenderFace } from "../lib/composite"
import { createDetector, createSegmenter, listedFaces } from "../lib/detect"
import { drawPreview } from "../lib/gl"
import { fitLongEdge } from "../lib/ingest"
import { applyLook, type LookId } from "../lib/looks"
import { clipStickers, clipTexts } from "../lib/overlay"
import { previewPixelSize } from "../lib/preview"
import { applyStoredPreset, commit, redo, undo, upsertPreset, type History, type Preset } from "../lib/recipe"
import { idbStore } from "../lib/store"
import {
  PRESET_KEY,
  dragField,
  fileDecision,
  framedOriginal,
  personWeights,
  pickedFace,
  readPresets,
  scaleMask,
  writeAdjust,
} from "../lib/studio"
import { NOSE_TIP, type Point } from "../lib/topology"
import { STUDIO_LIMITS, emptyRecipe, identityFaceAdjust, type FaceAdjust, type Recipe, type StickerKind } from "../lib/types"
import { studioView } from "../lib/view"
import { Panels, type SliderPhase } from "./panels"
import { Stage } from "./stage"

type Detected = { points: Point[]; score: number }
type Loaded = {
  id: string
  original: Image
  framed: Image
  faces: Detected[]
  person: Uint8Array | null
}

const action =
  "rounded-full bg-[#9c3d55] px-3 py-2 text-sm text-white hover:bg-[#7e3146] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430] disabled:opacity-40"
const quiet =
  "rounded-full border border-[#c5d0da] bg-white px-3 py-2 text-sm hover:border-[#9c3d55] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55] disabled:opacity-40"

export function Shell() {
  const fileRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const detectorRef = useRef<Awaited<ReturnType<typeof createDetector>> | null>(null)
  const segmenterRef = useRef<Awaited<ReturnType<typeof createSegmenter>> | null>(null)
  const loadedRef = useRef<Loaded | null>(null)
  const draftRef = useRef<Recipe>(emptyRecipe())
  const generation = useRef(0)
  const [model, setModel] = useState<"idle" | "loading" | "ready" | "failed">("loading")
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [history, setHistory] = useState<History>({ past: [], present: emptyRecipe(), future: [] })
  const [draft, setDraft] = useState<Recipe>(emptyRecipe())
  const [dragging, setDragging] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [target, setTarget] = useState<number | "all">("all")
  const [notice, setNotice] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const presets = useSyncExternalStore(subscribePresets, presetSnapshot, emptyPresets)
  loadedRef.current = loaded
  draftRef.current = draft

  useEffect(() => {
    let cancel = false
    void (async () => {
      try {
        const detector = await createDetector("IMAGE")
        if (cancel) return
        const segmenter = await createSegmenter()
        if (cancel) return
        detectorRef.current = detector
        segmenterRef.current = segmenter
        setModel("ready")
        const photo = loadedRef.current
        if (photo && photo.faces.length === 0) {
          const detected = await readFaces(photo.framed)
          if (cancel || detected.faces.length === 0) return
          const next = { ...draftRef.current, faces: Array.from({ length: detected.faces.length }, () => identityFaceAdjust()) }
          const updated = { ...photo, faces: detected.faces, person: detected.person }
          loadedRef.current = updated
          draftRef.current = next
          setLoaded(updated)
          setDraft(next)
          setHistory((current) => commit(current, next))
        }
      } catch {
        if (!cancel) setModel("failed")
      }
    })()
    return () => {
      cancel = true
    }
  }, [])

  useEffect(() => {
    if (!videoRef.current || !stream) return
    videoRef.current.srcObject = stream
    void videoRef.current.play()
  }, [stream])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement
      if (typing || event.key !== " ") return
      event.preventDefault()
      setComparing(event.type === "keydown")
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("keyup", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("keyup", onKey)
    }
  }, [])

  useEffect(() => {
    const current = loaded
    const canvas = canvasRef.current
    if (!current || !canvas) return
    let cancel = false
    const handle = requestAnimationFrame(() => {
      if (cancel) return
      paint(canvas, glRef.current, current, comparing ? framedOriginal(draft) : draft, dragging && !comparing)
    })
    return () => {
      cancel = true
      cancelAnimationFrame(handle)
    }
  }, [loaded, draft, dragging, comparing])

  const view = studioView({
    hasPhoto: loaded !== null,
    faceCount: loaded?.faces.length ?? 0,
    camera: false,
    model,
    cameraError,
  })

  function push(next: Recipe) {
    draftRef.current = next
    setDraft(next)
    setDragging(false)
    setHistory((current) => (sameRecipe(current.present, next) ? current : commit(current, next)))
  }

  function slide(next: Recipe, phase: SliderPhase) {
    draftRef.current = next
    setDraft(next)
    if (phase === "drag") setDragging(true)
    else push(next)
  }

  async function openFile(file: File) {
    const decision = fileDecision(file)
    if (!decision.ok) {
      setNotice(decision.message)
      return
    }
    setNotice(null)
    stopCamera()
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    const fitted = bitmapToImage(bitmap)
    bitmap.close()
    const id = crypto.randomUUID()
    try {
      await idbStore().put(id, file)
    } catch {
      setNotice("เก็บไฟล์ต้นฉบับไม่สำเร็จ")
    }
    const recipe = emptyRecipe()
    const framed = frameImage(fitted.image, recipe)
    const detected = await readFaces(framed)
    const next = fillDetected(recipe, detected.faces.length)
    const photo = { id, original: fitted.image, framed, faces: detected.faces, person: detected.person }
    loadedRef.current = photo
    setLoaded(photo)
    push(next)
    if (fitted.notice) setNotice(fitted.notice)
  }

  async function readFaces(image: Image): Promise<{ faces: Detected[]; person: Uint8Array | null }> {
    const detector = detectorRef.current
    if (!detector) return { faces: [], person: null }
    const canvas = imageToCanvas(image)
    const found = detector.detect(canvas)
    const faces = listedFaces(
      found.faceLandmarks.slice(0, STUDIO_LIMITS.maxFaces).map((marks) => ({
        score: 1,
        points: Array.from({ length: 478 }, (_, index) => ({
          x: (marks[index]?.x ?? 0) * image.width,
          y: (marks[index]?.y ?? 0) * image.height,
        })),
      })),
    )
    let person: Uint8Array | null = null
    const segmenter = segmenterRef.current
    const nose = faces[0]?.points[NOSE_TIP]
    if (segmenter && nose) {
      const segmented = segmenter.segment(canvas)
      const mask = segmented.categoryMask
      if (mask) {
        const categories = new Uint8Array(mask.getAsUint8Array())
        if (categories.length === image.width * image.height) person = personWeights(categories, image.width, image.height, nose.x, nose.y)
        mask.close()
      }
    }
    return { faces, person }
  }

  async function reframe(next: Recipe) {
    const current = loadedRef.current
    if (!current) return
    const token = ++generation.current
    const framed = frameImage(current.original, next)
    const detected = await readFaces(framed)
    if (token !== generation.current) return
    const photo = { ...current, framed, faces: detected.faces, person: detected.person }
    loadedRef.current = photo
    setLoaded(photo)
    const faces = detected.faces.length === next.faces.length ? next.faces : Array.from({ length: detected.faces.length }, () => identityFaceAdjust())
    push({ ...next, faces })
  }

  function stopCamera() {
    setStream((current) => {
      current?.getTracks().forEach((track) => track.stop())
      return null
    })
  }

  async function onCamera() {
    if (stream) {
      stopCamera()
      return
    }
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: STUDIO_LIMITS.liveWidth }, height: { ideal: STUDIO_LIMITS.liveHeight } },
        audio: false,
      })
      setCameraError(false)
      setStream(next)
    } catch {
      setCameraError(true)
    }
  }

  async function onExport(mime: "image/png" | "image/jpeg") {
    const current = loadedRef.current
    if (!current) return
    const recipe = draftRef.current
    const out = renderCpu(current.original, renderFaces(current, recipe), recipe)
    const bytes = await encodeInBrowser(out, mime)
    const blob = new Blob([new Uint8Array(bytes)], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = mime === "image/png" ? "studio.png" : "studio.jpg"
    link.click()
    URL.revokeObjectURL(url)
  }

  function editFace(edit: (face: FaceAdjust) => FaceAdjust, phase: SliderPhase) {
    slide(writeAdjust(draftRef.current, target, edit), phase)
  }

  const showPhoto = loaded !== null && stream === null
  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col">
      <a href="#studio-stage" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-2">
        ไปที่รูป
      </a>
      <header className="flex flex-wrap items-center gap-2 px-4 py-3">
        <h1 className="font-heading text-2xl text-balance text-[#1c2430]">ห้องแต่งรูป</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={action} onClick={() => fileRef.current?.click()}>
            เปิดรูป
          </button>
          <button type="button" className={action} onClick={() => void onCamera()}>
            เปิดกล้อง
          </button>
          {showPhoto ? (
            <>
              <button type="button" className={quiet} disabled={history.past.length === 0} onClick={() => restore(undo(history))}>
                เลิกทำ
              </button>
              <button type="button" className={quiet} disabled={history.future.length === 0} onClick={() => restore(redo(history))}>
                ทำซ้ำ
              </button>
              <button type="button" className={quiet} onPointerDown={() => setComparing(true)} onPointerUp={() => setComparing(false)} onPointerLeave={() => setComparing(false)}>
                เทียบ
              </button>
              <button type="button" className={action} onClick={() => void onExport("image/png")}>
                ส่งออก PNG
              </button>
              <button type="button" className={action} onClick={() => void onExport("image/jpeg")}>
                ส่งออก JPEG
              </button>
            </>
          ) : null}
        </div>
        {cameraError ? (
          <p className="basis-full text-sm text-[#9c3d55]" role="status">
            {view.cameraLine}
          </p>
        ) : null}
      </header>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.heic,.heif"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) void openFile(file)
        }}
      />
      <div className="grid flex-1 items-start md:grid-cols-[minmax(0,1fr)_320px]">
        <main id="studio-stage" className="px-4 pb-4">
          {stream ? (
            <video ref={videoRef} className="w-full rounded-3xl bg-black" playsInline muted autoPlay />
          ) : showPhoto && loaded ? (
            <Stage
              width={loaded.framed.width}
              height={loaded.framed.height}
              canvasRef={canvasRef}
              glRef={glRef}
              onHoldStart={() => setComparing(true)}
              onHoldEnd={() => setComparing(false)}
              onPick={(x, y) => setTarget(pickedFace(loaded.faces, x, y))}
            />
          ) : (
            <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
              <p className="max-w-md text-lg leading-relaxed">รูปและวิดีโออยู่บนเครื่องนี้</p>
              {view.headline && view.headline !== "รูปและวิดีโออยู่บนเครื่องนี้" ? (
                <p className="mt-3 text-sm text-[#9c3d55]">{view.headline}</p>
              ) : null}
              {notice ? (
                <p className="mt-3 max-w-md text-sm text-[#9c3d55]" role="status">
                  {notice}
                </p>
              ) : null}
              {cameraError ? <p className="mt-3 max-w-md text-sm text-[#9c3d55]">{view.cameraLine}</p> : null}
              <div className="mt-6 flex gap-2">
                <button type="button" className={action} onClick={() => fileRef.current?.click()}>
                  เปิดรูป
                </button>
                <button type="button" className={action} onClick={() => void onCamera()}>
                  เปิดกล้อง
                </button>
              </div>
            </div>
          )}
        </main>
        {showPhoto ? (
          <Panels
            recipe={draft}
            target={target}
            faceCount={loaded?.faces.length ?? 0}
            faceTools={view.panels.skin}
            headline={view.headline}
            notice={notice}
            blurBlocked={draft.backgroundBlur > 0 && loaded?.person === null}
            presets={presets}
            onTarget={setTarget}
            onLook={(look: LookId) => push(applyLook(draftRef.current, look, target))}
            onSkin={(key, value, phase) => editFace((face) => ({ ...face, skin: { ...face.skin, [key]: value } }), phase)}
            onShape={(key, value, phase) => editFace((face) => ({ ...face, shape: { ...face.shape, [key]: value } }), phase)}
            onPaint={(key, amount, phase) => editFace((face) => ({ ...face, makeup: { ...face.makeup, [key]: { ...face.makeup[key], amount } } }), phase)}
            onPaintHex={(key, hex) => editFace((face) => ({ ...face, makeup: { ...face.makeup, [key]: { ...face.makeup[key], hex } } }), "commit")}
            onUnitMakeup={(key, value, phase) => editFace((face) => ({ ...face, makeup: { ...face.makeup, [key]: value } }), phase)}
            onLight={(key, value, phase) => slide({ ...draftRef.current, light: { ...draftRef.current.light, [key]: value } }, phase)}
            onBlur={(value, phase) => slide({ ...draftRef.current, backgroundBlur: value }, phase)}
            onTurn={() => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, turns: nextTurn(draftRef.current.frame.turns) } })}
            onFlip={() => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, flipX: !draftRef.current.frame.flipX } })}
            onCrop={(crop) => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, crop } })}
            onAddText={(body) => push({ ...draftRef.current, texts: clipTexts([...draftRef.current.texts, { id: crypto.randomUUID(), body, x: 0, y: 0, size: 24, hex: "#1c2430" }]) })}
            onText={(id, patch, phase) => slide({ ...draftRef.current, texts: draftRef.current.texts.map((text) => (text.id === id ? { ...text, ...patch } : text)) }, phase)}
            onRemoveText={(id) => push({ ...draftRef.current, texts: draftRef.current.texts.filter((text) => text.id !== id) })}
            onAddSticker={(kind: StickerKind) =>
              push({
                ...draftRef.current,
                stickers: clipStickers([...draftRef.current.stickers, { id: crypto.randomUUID(), kind, anchor: "nose", dx: 0, dy: 0, scale: 40, face: target }]),
              })
            }
            onSticker={(id, patch, phase) =>
              slide({ ...draftRef.current, stickers: draftRef.current.stickers.map((sticker) => (sticker.id === id ? { ...sticker, ...patch } : sticker)) }, phase)
            }
            onRemoveSticker={(id) => push({ ...draftRef.current, stickers: draftRef.current.stickers.filter((sticker) => sticker.id !== id) })}
            onSavePreset={(name) => {
              savePresets(upsertPreset(presets, name, draftRef.current))
            }}
            onApplyPreset={(preset) => {
              const applied = applyStoredPreset(loaded?.faces.length ?? 0, preset.recipe)
              if (applied.notice) setNotice(applied.notice)
              const frameChanged = JSON.stringify(applied.recipe.frame) !== JSON.stringify(draftRef.current.frame)
              if (frameChanged) void reframe(applied.recipe)
              else push(applied.recipe)
            }}
          />
        ) : null}
      </div>
    </div>
  )

  function restore(next: History) {
    const frameChanged = JSON.stringify(next.present.frame) !== JSON.stringify(history.present.frame)
    draftRef.current = next.present
    setDraft(next.present)
    setDragging(false)
    setHistory(next)
    if (frameChanged) void applyFrame(next.present)
  }

  async function applyFrame(recipe: Recipe) {
    const current = loadedRef.current
    if (!current) return
    const token = ++generation.current
    const framed = frameImage(current.original, recipe)
    const detected = await readFaces(framed)
    if (token !== generation.current) return
    const photo = { ...current, framed, faces: detected.faces, person: detected.person }
    loadedRef.current = photo
    setLoaded(photo)
  }
}

function fillDetected(recipe: Recipe, count: number): Recipe {
  return { ...recipe, faces: Array.from({ length: count }, () => identityFaceAdjust()) }
}

function nextTurn(turns: Recipe["frame"]["turns"]): Recipe["frame"]["turns"] {
  if (turns === 0) return 1
  if (turns === 1) return 2
  if (turns === 2) return 3
  return 0
}

function sameRecipe(a: Recipe, b: Recipe): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function renderFaces(photo: Loaded, recipe: Recipe): RenderFace[] {
  return photo.faces.map((face, index) => ({
    points: face.points,
    score: face.score,
    person: photo.person,
    adjust: recipe.faces[index] ?? identityFaceAdjust(),
  }))
}

function paint(canvas: HTMLCanvasElement, glCanvas: HTMLCanvasElement | null, photo: Loaded, recipe: Recipe, drag: boolean) {
  const fit = previewPixelSize(photo.framed.width, photo.framed.height)
  const preview = scaleImage(photo.framed, fit.width, fit.height)
  const sx = fit.width / photo.framed.width
  const sy = fit.height / photo.framed.height
  const person = photo.person ? scaleMask(photo.person, photo.framed.width, photo.framed.height, fit.width, fit.height) : null
  const baked: Recipe = { ...recipe, frame: { turns: 0, flipX: false, crop: null } }
  const faces = photo.faces.map((face, index) => ({
    points: face.points.map((point) => ({ x: point.x * sx, y: point.y * sy })),
    score: face.score,
    person,
    adjust: baked.faces[index] ?? identityFaceAdjust(),
  }))
  if (drag && glCanvas) {
    const gl = glCanvas.getContext("webgl2")
    if (gl) {
      glCanvas.width = fit.width
      glCanvas.height = fit.height
      const source = document.createElement("canvas")
      source.width = preview.width
      source.height = preview.height
      source.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(preview.rgba), preview.width, preview.height), 0, 0)
      drawPreview(
        gl,
        source,
        dragField(
          fit.width,
          fit.height,
          faces.map((face) => ({ points: face.points, shape: face.adjust.shape, person: face.person })),
        ),
        fit.width,
        fit.height,
      )
      glCanvas.classList.remove("invisible")
      return
    }
  }
  if (glCanvas) glCanvas.classList.add("invisible")
  const out = renderCpu(preview, faces, baked)
  canvas.width = out.width
  canvas.height = out.height
  canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(out.rgba), out.width, out.height), 0, 0)
}

function scaleImage(image: Image, width: number, height: number): Image {
  if (image.width === width && image.height === height) return image
  const source = document.createElement("canvas")
  source.width = image.width
  source.height = image.height
  source.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0)
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  canvas.getContext("2d")?.drawImage(source, 0, 0, width, height)
  const data = canvas.getContext("2d")?.getImageData(0, 0, width, height)
  return { width, height, rgba: data?.data ?? new Uint8ClampedArray(width * height * 4) }
}

function imageToCanvas(image: Image): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0)
  return canvas
}

const presetListeners = new Set<() => void>()
let presetCache: Preset[] | null = null

function subscribePresets(listener: () => void) {
  presetListeners.add(listener)
  return () => {
    presetListeners.delete(listener)
  }
}

function presetSnapshot(): Preset[] {
  presetCache ??= readPresets(localStorage.getItem(PRESET_KEY))
  return presetCache
}

const noPresets: Preset[] = []

function emptyPresets(): Preset[] {
  return noPresets
}

function savePresets(next: Preset[]) {
  localStorage.setItem(PRESET_KEY, JSON.stringify(next))
  presetCache = next
  presetListeners.forEach((listener) => listener())
}

function bitmapToImage(bitmap: ImageBitmap): { image: Image; notice: string | null } {
  const fit = fitLongEdge(bitmap.width, bitmap.height, 4096)
  const canvas = document.createElement("canvas")
  canvas.width = fit.width
  canvas.height = fit.height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("วาดไฟล์ไม่ได้")
  context.drawImage(bitmap, 0, 0, fit.width, fit.height)
  const data = context.getImageData(0, 0, fit.width, fit.height)
  return { image: { width: fit.width, height: fit.height, rgba: data.data }, notice: fit.notice }
}
