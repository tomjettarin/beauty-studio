"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { encodeInBrowser } from "../lib/encode-browser"
import { frameImage, prepareRaster, renderCpu, type Image, type RasterSlot, type RenderFace } from "../lib/composite"
import { createBoxDetector, createDetector, createHairSegmenter, createSegmenter, createSkinSegmenter, listedFaces } from "../lib/detect"
import { cubeFile, rememberLut } from "../lib/filters"
import { stillFaces } from "../lib/still-faces"
import { hairMaskFromResult } from "../lib/hair"
import { drawGrade, gradeOnGpu } from "../lib/grade-gl"
import { drawPreview } from "../lib/gl"
import { interactivePixelSize, notePaint, noteTask, scaleShape, shapeGain } from "../lib/interactive"
import { bitmapFromFile, isHeicFile } from "../lib/heic"
import { fitLongEdge } from "../lib/ingest"
import { cropKeepingFace, idCrop, identityCurve, identityFinish } from "../lib/finish"
import { parseCube } from "../lib/lut"
import { clipStickers, clipTexts, pickLayer, setPhotoBackdrop, stickerContains, stickerPose, textBox } from "../lib/overlay"
import { collage, idSheet } from "../lib/sheet"
import { zipFiles } from "../lib/zip"
import { fadePoints, livePreviewSize, scaleAdjust, smoothPoints } from "../lib/live"
import { applyLook, type LookId } from "../lib/looks"
import { stickerShade } from "../lib/sticker-art"
import { applyStoredPreset, commit, redo, undo, upsertPreset, type History, type Preset } from "../lib/recipe"
import { faceFade, nextDetectInterval, type Euro } from "../lib/runtime"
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
import { quietThirdPartyLogs } from "../lib/quiet"
import type { PaintJob, PaintReply } from "../lib/paint-job"
import { CHIN, FOREHEAD, NOSE_TIP, interocular, type Point } from "../lib/topology"

quietThirdPartyLogs()
import { STUDIO_LIMITS, clampMilli, emptyRecipe, identityFaceAdjust, type ColorBands, type FaceAdjust, type Recipe, type StickerKind } from "../lib/types"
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
  hair: Uint8Array | null
  skin: Uint8Array | null
}

type LayerDrag = {
  kind: "sticker" | "text"
  id: string
  mode: "move" | "scale" | "rotate"
  x: number
  y: number
  dx: number
  dy: number
  scale: number
  turn: number
  textX: number
  textY: number
}

type Ghost =
  | { kind: "sticker"; stickerKind: StickerKind; x: number; y: number; size: number; rotation: number }
  | { kind: "text"; body: string; x: number; y: number; size: number; hex: string; outline?: boolean; shadow?: boolean }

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
  const faceFinderRef = useRef<Awaited<ReturnType<typeof createBoxDetector>> | null>(null)
  const segmenterRef = useRef<Awaited<ReturnType<typeof createSegmenter>> | null>(null)
  const hairRef = useRef<Awaited<ReturnType<typeof createHairSegmenter>> | null>(null)
  const skinRef = useRef<Awaited<ReturnType<typeof createSkinSegmenter>> | null>(null)
  const loadedRef = useRef<Loaded | null>(null)
  const draftRef = useRef<Recipe>(emptyRecipe())
  const generation = useRef(0)
  const liveDetectorRef = useRef<Awaited<ReturnType<typeof createDetector>> | null>(null)
  const liveSegmenterRef = useRef<Awaited<ReturnType<typeof createSegmenter>> | null>(null)
  const liveHairRef = useRef<Awaited<ReturnType<typeof createHairSegmenter>> | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const trackRef = useRef<LiveTrack>(emptyTrack())
  const fpsRef = useRef<{ t: number; fps: number }[]>([])
  const frameRef = useRef(0)
  const [model, setModel] = useState<"idle" | "loading" | "ready" | "failed">("loading")
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [history, setHistory] = useState<History>({ past: [], present: emptyRecipe(), future: [] })
  const [draft, setDraft] = useState<Recipe>(emptyRecipe())
  const [dragging, setDragging] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [target, setTarget] = useState<number | "all">("all")
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [settling, setSettling] = useState(false)
  const [tool, setTool] = useState<"pick" | "heal" | "push" | "shrink" | "expand">("pick")
  const [brushSize, setBrushSize] = useState(8)
  const [shapeTab, setShapeTab] = useState(false)
  const [protectBg, setProtectBg] = useState(true)
  const [brushStrength, setBrushStrength] = useState(80)
  const [selected, setSelected] = useState<{ kind: "sticker" | "text"; id: string } | null>(null)
  const [lifted, setLifted] = useState<string | null>(null)
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const selectedRef = useRef(selected)
  const dragRef = useRef<LayerDrag | null>(null)
  const stageBox = useRef<HTMLDivElement>(null)
  const pendingDraft = useRef<Recipe | null>(null)
  const slideFrame = useRef(0)
  selectedRef.current = selected
  const [exportOpen, setExportOpen] = useState(false)
  const [lutTick, setLutTick] = useState(0)
  const [cameraError, setCameraError] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [live, setLive] = useState(false)
  const [recording, setRecording] = useState(false)
  const [liveBox, setLiveBox] = useState<{ width: number; height: number }>({ width: STUDIO_LIMITS.liveWidth, height: STUDIO_LIMITS.liveHeight })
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
        const hair = await createHairSegmenter()
        if (cancel) return
        detectorRef.current = detector
        segmenterRef.current = segmenter
        hairRef.current = hair
        try {
          skinRef.current = await createSkinSegmenter()
        } catch {
          skinRef.current = null
        }
        if (cancel) return
        try {
          faceFinderRef.current = await createBoxDetector("IMAGE")
        } catch {
          faceFinderRef.current = null
        }
        if (cancel) return
        setModel("ready")
        const photo = loadedRef.current
        if (photo && photo.faces.length === 0) {
          const detected = await readFaces(photo.framed)
          if (cancel || detected.faces.length === 0) return
          const next = { ...draftRef.current, faces: Array.from({ length: detected.faces.length }, () => identityFaceAdjust()) }
          const updated = { ...photo, faces: detected.faces, person: detected.person, hair: detected.hair, skin: detected.skin }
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
    if (typeof PerformanceObserver === "undefined") return
    let observer: PerformanceObserver | null = null
    try {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) noteTask(entry.duration)
      })
      observer.observe({ type: "longtask", buffered: true })
    } catch {
      return
    }
    return () => observer?.disconnect()
  }, [])

  useEffect(() => {
    const current = loaded
    const canvas = canvasRef.current
    if (stream || !current || !canvas) return
    let cancel = false
    const handle = requestAnimationFrame(() => {
      if (cancel) return
      const shown = lifted
        ? {
            ...(comparing ? framedOriginal(draft) : draft),
            stickers: (comparing ? framedOriginal(draft) : draft).stickers.filter((item) => item.id !== lifted),
            texts: (comparing ? framedOriginal(draft) : draft).texts.filter((item) => item.id !== lifted),
          }
        : comparing
          ? framedOriginal(draft)
          : draft
      paint(canvas, glRef.current, stageBox.current, current, shown, dragging && !comparing, setSettling, !comparing)
    })
    return () => {
      cancel = true
      cancelAnimationFrame(handle)
    }
  }, [loaded, draft, dragging, comparing, stream, lifted, lutTick])

  useEffect(() => {
    if (!live || !stream) return
    let stop = false
    const tick = (now: number) => {
      if (stop) return
      const video = videoRef.current
      const canvas = canvasRef.current
      const detector = liveDetectorRef.current
      if (video && canvas && detector && video.readyState >= 2 && video.videoWidth > 0) {
        stepLive(video, canvas, detector, liveSegmenterRef.current, liveHairRef.current, draftRef.current, comparing, trackRef.current, fpsRef, frameRef, now)
      }
      requestAnimationFrame(tick)
    }
    const handle = requestAnimationFrame(tick)
    return () => {
      stop = true
      cancelAnimationFrame(handle)
    }
  }, [live, stream, comparing])

  const view = studioView({
    hasPhoto: loaded !== null || live,
    faceCount: live ? 0 : (loaded?.faces.length ?? 0),
    camera: live,
    model,
    cameraError,
  })

  function paintDraft(recipe: Recipe) {
    const photo = loadedRef.current
    const canvas = canvasRef.current
    if (!photo || !canvas || stream || comparing) return
    paint(canvas, glRef.current, stageBox.current, photo, recipe, true, setSettling, false)
  }

  function push(next: Recipe) {
    draftRef.current = next
    setDraft(next)
    setDragging(false)
    setHistory((current) => (sameRecipe(current.present, next) ? current : commit(current, next)))
  }

  function slide(next: Recipe, phase: SliderPhase) {
    draftRef.current = next
    if (phase === "drag") {
      pendingDraft.current = next
      if (slideFrame.current === 0) paintDraft(next)
      if (slideFrame.current !== 0) return
      slideFrame.current = requestAnimationFrame(() => {
        slideFrame.current = 0
        const recipe = pendingDraft.current
        if (recipe && recipe !== next) paintDraft(recipe)
      })
      return
    }
    if (slideFrame.current !== 0) cancelAnimationFrame(slideFrame.current)
    slideFrame.current = 0
    pendingDraft.current = null
    push(next)
  }

  async function openFile(file: File) {
    const decision = fileDecision(file)
    if (!decision.ok) {
      setNotice(decision.message)
      return
    }
    setNotice(null)
    setCameraError(false)
    setPhotoBackdrop(null)
    setTool("pick")
    setSelected(null)
    setLifted(null)
    setGhost(null)
    stopCamera()
    setBusy("กำลังเปิดรูป")
    try {
      const bitmap = await bitmapFromFile(file)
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
      setBusy("กำลังหาหน้า")
      await new Promise((resolve) => setTimeout(resolve, 30))
      const detected = await readFaces(framed)
      const next = fillDetected(recipe, detected.faces.length)
      const photo = { id, original: fitted.image, framed, faces: detected.faces, person: detected.person, hair: detected.hair, skin: detected.skin }
      loadedRef.current = photo
      setLoaded(photo)
      push(next)
      if (fitted.notice) setNotice(fitted.notice)
    } catch {
      setNotice(isHeicFile(file) ? "เปิด HEIC ไม่ได้" : "เปิดรูปไม่สำเร็จ")
    } finally {
      setBusy(null)
    }
  }

  async function readFaces(image: Image): Promise<{ faces: Detected[]; person: Uint8Array | null; hair: Uint8Array | null; skin: Uint8Array | null }> {
    const detector = detectorRef.current
    if (!detector) return { faces: [], person: null, hair: null, skin: null }
    const canvas = imageToCanvas(image)
    const finder = faceFinderRef.current
    const faces = listedFaces(
      finder
        ? stillFaces(canvas, detector, finder)
        : detector.detect(canvas).faceLandmarks.slice(0, STUDIO_LIMITS.maxFaces).map((marks) => ({
            score: 1,
            points: Array.from({ length: 478 }, (_, index) => ({
              x: (marks[index]?.x ?? 0) * image.width,
              y: (marks[index]?.y ?? 0) * image.height,
            })),
          })),
    )
    let person: Uint8Array | null = null
    let hair: Uint8Array | null = null
    let skin: Uint8Array | null = null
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
    const hairSegmenter = hairRef.current
    if (hairSegmenter && nose) {
      const segmented = hairSegmenter.segment(canvas)
      hair = hairMaskFromResult(image.width, image.height, segmented)
    }
    const skinSegmenter = skinRef.current
    if (skinSegmenter && nose) {
      const segmented = skinSegmenter.segment(canvas)
      const mask = segmented.categoryMask
      if (mask) {
        const categories = new Uint8Array(mask.getAsUint8Array())
        if (categories.length === image.width * image.height) skin = categories
        mask.close()
      }
    }
    return { faces, person, hair, skin }
  }

  async function reframe(next: Recipe) {
    const current = loadedRef.current
    if (!current) return
    const token = ++generation.current
    setBusy("กำลังหาหน้า")
    try {
      const framed = frameImage(current.original, next)
      const detected = await readFaces(framed)
      if (token !== generation.current) return
      const photo = { ...current, framed, faces: detected.faces, person: detected.person, hair: detected.hair, skin: detected.skin }
      loadedRef.current = photo
      setLoaded(photo)
      const faces = detected.faces.length === next.faces.length ? next.faces : Array.from({ length: detected.faces.length }, () => identityFaceAdjust())
      push({ ...next, faces })
    } finally {
      if (token === generation.current) setBusy(null)
    }
  }

  function stopCamera() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop()
    setRecording(false)
    setLive(false)
    trackRef.current = emptyTrack()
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
      liveDetectorRef.current = await createDetector("VIDEO")
      liveSegmenterRef.current = await createSegmenter("VIDEO")
      liveHairRef.current = await createHairSegmenter("VIDEO")
      if (draftRef.current.faces.length === 0) push({ ...draftRef.current, faces: [identityFaceAdjust()] })
      setLive(true)
    } catch (error) {
      setLive(false)
      setStream((current) => {
        current?.getTracks().forEach((track) => track.stop())
        return null
      })
      if (error instanceof DOMException) setCameraError(true)
      else setModel("failed")
    }
  }

  async function captureStill() {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) return
    const image = videoFrame(video, video.videoWidth, video.videoHeight)
    const detected = await readFaces(image)
    const shared = scaleAdjust(draftRef.current.faces[0] ?? identityFaceAdjust(), 1)
    const recipe = { ...draftRef.current, frame: { turns: 0 as const, flipX: false, crop: null }, faces: detected.faces.map(() => shared) }
    const out = renderCpu(
      image,
      detected.faces.map((face) => ({ points: face.points, score: face.score, person: detected.person, adjust: shared })),
      recipe,
      detected.hair,
      detected.skin,
    )
    const bytes = await encodeInBrowser(out, "image/png")
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: "image/png" }), "studio.png")
  }

  function toggleRecord() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop()
      return
    }
    const canvas = canvasRef.current
    if (!canvas || typeof MediaRecorder === "undefined") return
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm"
    if (!MediaRecorder.isTypeSupported(mime)) {
      setNotice("บันทึกวิดีโอไม่ได้")
      return
    }
    const recorded = canvas.captureStream(30)
    const recorder = new MediaRecorder(recorded, { mimeType: mime })
    const chunks: Blob[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }
    recorder.onstop = () => {
      downloadBlob(new Blob(chunks, { type: "video/webm" }), "studio.webm")
      setRecording(false)
      recorderRef.current = null
    }
    recorder.start()
    recorderRef.current = recorder
    setRecording(true)
  }

  async function onExport(mime: "image/png" | "image/jpeg") {
    const current = loadedRef.current
    if (!current) return
    const recipe = draftRef.current
    const out = renderStill(current, recipe)
    const bytes = await encodeInBrowser(out, mime)
    const blob = new Blob([new Uint8Array(bytes)], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = mime === "image/png" ? "studio.png" : "studio.jpg"
    link.click()
    URL.revokeObjectURL(url)
  }

  async function bitmapFrom(file: File): Promise<Image | null> {
    const decision = fileDecision(file)
    if (!decision.ok) {
      setNotice(decision.message)
      return null
    }
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    const fitted = fitLongEdge(bitmap.width, bitmap.height, 1600)
    const canvas = new OffscreenCanvas(fitted.width, fitted.height)
    const context = canvas.getContext("2d")
    if (!context) return null
    context.drawImage(bitmap, 0, 0, fitted.width, fitted.height)
    const data = context.getImageData(0, 0, fitted.width, fitted.height)
    return { width: data.width, height: data.height, rgba: new Uint8ClampedArray(data.data) }
  }

  async function onPhoto(file: File) {
    const image = await bitmapFrom(file)
    if (!image) return
    setPhotoBackdrop(image)
    push({ ...draftRef.current, backgroundPhoto: true, backgroundClear: false })
  }

  async function onCollage(files: File[], layout: "2" | "3" | "4" | "6") {
    const images: Image[] = []
    for (const file of files.slice(0, 6)) {
      const image = await bitmapFrom(file)
      if (image) images.push(image)
    }
    if (images.length < 2) return
    const sheet = collage(images, layout)
    const bytes = await encodeInBrowser(sheet, "image/png")
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: "image/png" }), "collage.png")
  }

  async function onSheet() {
    const current = loadedRef.current
    if (!current) return
    const out = renderStill(current, draftRef.current)
    const sheet = idSheet(out, 2, 2)
    const bytes = await encodeInBrowser(sheet, "image/png")
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: "image/png" }), "id-sheet.png")
  }

  async function onZip() {
    const current = loadedRef.current
    if (!current) return
    const out = renderStill(current, draftRef.current)
    const png = new Uint8Array(await encodeInBrowser(out, "image/png"))
    const jpeg = new Uint8Array(await encodeInBrowser(out, "image/jpeg"))
    const zipped = zipFiles([
      { name: "studio.png", data: png },
      { name: "studio.jpg", data: jpeg },
    ])
    downloadBlob(new Blob([new Uint8Array(zipped)], { type: "application/zip" }), "studio.zip")
  }

  function onBrush(x: number, y: number) {
    const photo = loadedRef.current
    if (!photo) return
    const nx = x / photo.framed.width
    const ny = y / photo.framed.height
    const radius = brushSize / 100
    const power = brushStrength / 100
    if (tool === "heal") {
      push({ ...draftRef.current, spots: [...(draftRef.current.spots ?? []), { x: nx, y: ny, radius, strength: power }] })
      return
    }
    if (tool === "push" || tool === "shrink" || tool === "expand") {
      push({
        ...draftRef.current,
        liquify: [...(draftRef.current.liquify ?? []), { mode: tool, x: nx, y: ny, radius, dx: tool === "push" ? 0.14 : 0, dy: 0, power, protect: protectBg }],
      })
    }
  }

  function onLayerDown(x: number, y: number) {
    const photo = loadedRef.current
    if (!photo || tool !== "pick") return false
    const hit = pickLayer(photo.framed.width, photo.framed.height, photo.faces, draftRef.current.stickers, draftRef.current.texts, x, y, selectedRef.current)
    if (!hit) {
      setSelected(null)
      return false
    }
    startDrag(photo, hit.kind, hit.id, hit.mode, x, y)
    return true
  }

  function onLayerMove(x: number, y: number) {
    const photo = loadedRef.current
    const drag = dragRef.current
    if (!photo || !drag) return
    dragRef.current = movedDrag(photo, draftRef.current, drag, x, y)
    setGhost(ghostFor(photo, draftRef.current, dragRef.current))
  }

  function onLayerUp() {
    const drag = dragRef.current
    dragRef.current = null
    setLifted(null)
    setGhost(null)
    if (!drag) return
    if (drag.kind === "sticker") {
      push({
        ...draftRef.current,
        stickers: draftRef.current.stickers.map((sticker) =>
          sticker.id === drag.id ? { ...sticker, dx: drag.dx, dy: drag.dy, scale: clampMilli(drag.scale, "unit"), turn: drag.turn } : sticker,
        ),
      })
      return
    }
    push({
      ...draftRef.current,
      texts: draftRef.current.texts.map((text) =>
        text.id === drag.id ? { ...text, x: clampMilli(drag.textX, "bipolar"), y: clampMilli(drag.textY, "bipolar") } : text,
      ),
    })
  }

  function startDrag(photo: Loaded, kind: "sticker" | "text", id: string, mode: LayerDrag["mode"], x: number, y: number) {
    const sticker = draftRef.current.stickers.find((item) => item.id === id)
    const text = draftRef.current.texts.find((item) => item.id === id)
    const drag: LayerDrag = {
      kind,
      id,
      mode,
      x,
      y,
      dx: sticker?.dx ?? 0,
      dy: sticker?.dy ?? 0,
      scale: sticker?.scale ?? 100,
      turn: sticker?.turn ?? 0,
      textX: text?.x ?? 0,
      textY: text?.y ?? 0,
    }
    dragRef.current = drag
    setSelected({ kind, id })
    setLifted(id)
    setGhost(ghostFor(photo, draftRef.current, drag))
  }

  function editFace(edit: (face: FaceAdjust) => FaceAdjust, phase: SliderPhase) {
    slide(writeAdjust(draftRef.current, target, edit), phase)
  }

  const showPhoto = loaded !== null && stream === null
  return (
    <div
      className="mx-auto flex h-dvh max-w-6xl flex-col"
      aria-busy={busy !== null}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        const file = event.dataTransfer.files[0]
        if (file) void openFile(file)
      }}
    >
      <a href="#studio-stage" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-2">
        ไปที่รูป
      </a>
      <header className="flex flex-wrap items-center gap-2 px-4 py-3">
        <h1 className="font-heading text-2xl text-balance text-[#1c2430]">ห้องแต่งรูป</h1>
        {busy ? (
          <p className="text-sm text-[#9c3d55]" role="status">
            {busy}
          </p>
        ) : null}
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={action} onClick={() => fileRef.current?.click()}>
            เปิดรูป
          </button>
          <button type="button" className={action} onClick={() => void onCamera()}>
            {stream ? "ปิดกล้อง" : "เปิดกล้อง"}
          </button>
          {live ? (
            <>
              <button type="button" className={action} onClick={() => void captureStill()}>
                ถ่ายภาพ
              </button>
              <button type="button" className={action} onClick={toggleRecord}>
                {recording ? "หยุดบันทึก" : "บันทึกวิดีโอ"}
              </button>
            </>
          ) : null}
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
              <div className="relative">
                <button type="button" className={action} aria-expanded={exportOpen} onClick={() => setExportOpen((open) => !open)}>
                  ส่งออก
                </button>
                {exportOpen ? (
                  <div className="absolute right-0 z-20 mt-2 flex w-44 flex-col gap-1 rounded-2xl border border-[#c5d0da] bg-white p-2">
                    <button type="button" className={quiet} onClick={() => { setExportOpen(false); void onExport("image/png") }}>
                      ส่งออก PNG
                    </button>
                    <button type="button" className={quiet} onClick={() => { setExportOpen(false); void onExport("image/jpeg") }}>
                      ส่งออก JPEG
                    </button>
                    <button type="button" className={quiet} onClick={() => { setExportOpen(false); void onExport("image/png"); void onExport("image/jpeg") }}>
                      ส่งออกทั้งคู่
                    </button>
                    <button type="button" className={quiet} onClick={() => { setExportOpen(false); void onZip() }}>
                      ส่งออก ZIP
                    </button>
                    <button type="button" className={quiet} onClick={() => { setExportOpen(false); void onSheet() }}>
                      แผ่นรูปติดบัตร
                    </button>
                  </div>
                ) : null}
              </div>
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
      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(0,1fr)_360px]">
        <main id="studio-stage" className="min-h-0 flex-1 overflow-auto px-4 pb-2">
          {stream ? (
            <div>
              <video
                ref={videoRef}
                className={live ? "sr-only" : "w-full rounded-3xl bg-black"}
                playsInline
                muted
                autoPlay
                onLoadedMetadata={(event) => setLiveBox({ width: event.currentTarget.videoWidth || STUDIO_LIMITS.liveWidth, height: event.currentTarget.videoHeight || STUDIO_LIMITS.liveHeight })}
              />
              {live ? (
                <Stage
                  width={liveBox.width}
                  height={liveBox.height}
                  canvasRef={canvasRef}
                  glRef={glRef}
                  onHoldStart={() => setComparing(true)}
                  onHoldEnd={() => setComparing(false)}
                  brushRadius={shapeTab && tool !== "pick" ? brushSize / 100 : 0}
                  onPick={() => undefined}
                  onBrush={tool === "pick" ? undefined : onBrush}
                />
              ) : null}
            </div>
          ) : showPhoto && loaded ? (
            <div ref={stageBox} className="relative" style={{ containerType: "size" }}>
              <Stage
                width={loaded.framed.width}
                height={loaded.framed.height}
                canvasRef={canvasRef}
                glRef={glRef}
                brushRadius={shapeTab && tool !== "pick" ? brushSize / 100 : 0}
                onHoldStart={() => setComparing(true)}
                onHoldEnd={() => setComparing(false)}
                onPick={(x, y) => {
                  setSelected(null)
                  setTarget(pickedFace(loaded.faces, x, y))
                }}
                onBrush={tool === "pick" ? undefined : onBrush}
                onLayerDown={onLayerDown}
                onLayerMove={onLayerMove}
                onLayerUp={onLayerUp}
              />
              {settling ? (
                <p className="pointer-events-none absolute top-3 right-3 z-20 rounded-full bg-[#1c2430]/75 px-3 py-1 text-xs text-white" role="status">
                  กำลังเกลาภาพ
                </p>
              ) : null}
              {ghost ? <LayerGhost ghost={ghost} height={loaded.framed.height} /> : null}
              {selected?.kind === "sticker" ? (
                <StickerHandles photo={loaded} recipe={draft} id={selected.id} ghost={ghost} onDown={startDrag} onMove={onLayerMove} onUp={onLayerUp} />
              ) : null}
              <button
                type="button"
                className="absolute bottom-3 left-3 z-20 rounded-full border border-[#c5d0da] bg-white px-3 py-2 text-sm text-[#1c2430] shadow"
                onPointerDown={() => setComparing(true)}
                onPointerUp={() => setComparing(false)}
                onPointerLeave={() => setComparing(false)}
              >
                เทียบ
              </button>
            </div>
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
        {showPhoto || live ? (
          <Panels
            recipe={draft.faces.length > 0 ? draft : { ...draft, faces: [identityFaceAdjust()] }}
            target={live ? 0 : target}
            faceCount={live ? 0 : (loaded?.faces.length ?? 0)}
            faceTools={view.panels.skin}
            headline={live ? view.cameraLine : view.headline}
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
            onFinish={(key, value, phase) =>
              slide({ ...draftRef.current, filter: null, finish: { ...(draftRef.current.finish ?? identityFinish()), [key]: value } }, phase)
            }
            onFilter={(finish) => push({ ...draftRef.current, filter: null, finish })}
            onId={(ratioW, ratioH) => {
              const photo = loadedRef.current
              if (!photo) return
              const face = photo.faces[0]
              const local = face
                ? cropKeepingFace(photo.framed.width, photo.framed.height, ratioW, ratioH, face.points[FOREHEAD].y, face.points[CHIN].y, interocular(face.points) * 0.9)
                : idCrop(photo.framed.width, photo.framed.height, ratioW, ratioH)
              const base = draftRef.current.frame.crop
              const crop = base && base.w > 0 && base.h > 0
                ? { x: base.x + local.x * base.w, y: base.y + local.y * base.h, w: local.w * base.w, h: local.h * base.h }
                : local
              void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, crop } })
            }}
            onBackdrop={(hex) => push({ ...draftRef.current, backgroundHex: hex })}
            onTurn={() => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, turns: nextTurn(draftRef.current.frame.turns) } })}
            onFlip={() => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, flipX: !draftRef.current.frame.flipX } })}
            onCrop={(crop) => void reframe({ ...draftRef.current, frame: { ...draftRef.current.frame, crop } })}
            onAddText={(body) => push({ ...draftRef.current, texts: clipTexts([...draftRef.current.texts, { id: crypto.randomUUID(), body, x: 0, y: 18, size: 36, hex: "#ffffff" }]) })}
            onText={(id, patch, phase) => slide({ ...draftRef.current, texts: draftRef.current.texts.map((text) => (text.id === id ? { ...text, ...patch } : text)) }, phase)}
            onRemoveText={(id) => push({ ...draftRef.current, texts: draftRef.current.texts.filter((text) => text.id !== id) })}
            onAddSticker={(kind: StickerKind) =>
              push({
                ...draftRef.current,
                stickers: clipStickers([
                  ...draftRef.current.stickers,
                  {
                    id: crypto.randomUUID(),
                    kind,
                    anchor: "forehead",
                    dx: ((draftRef.current.stickers.length % 3) - 1) * 0.9,
                    dy: 0.15,
                    scale: 100,
                    face: target,
                  },
                ]),
              })
            }
            onSticker={(id, patch, phase) =>
              slide({ ...draftRef.current, stickers: draftRef.current.stickers.map((sticker) => (sticker.id === id ? { ...sticker, ...patch } : sticker)) }, phase)
            }
            onRemoveSticker={(id) => push({ ...draftRef.current, stickers: draftRef.current.stickers.filter((sticker) => sticker.id !== id) })}
            tool={tool}
            onTool={setTool}
            brushSize={brushSize}
            brushStrength={brushStrength}
            onBrushSize={setBrushSize}
            onBrushStrength={setBrushStrength}
            protectBackground={protectBg}
            onProtect={setProtectBg}
            onTab={(tab) => setShapeTab(tab === "รูปหน้า")}
            onHair={(hex, amount, phase) => slide({ ...draftRef.current, hair: { hex, amount } }, phase)}
            onBorder={(id) => push({ ...draftRef.current, border: id })}
            onLut={(id) => push({ ...draftRef.current, filter: null, finish: { ...(draftRef.current.finish ?? identityFinish()), lut: id, cube: null } })}
            onCube={(text) => {
              if (!parseCube(text)) {
                setNotice("ไฟล์ LUT ใช้ไม่ได้")
                return
              }
              push({ ...draftRef.current, filter: null, finish: { ...(draftRef.current.finish ?? identityFinish()), lut: null, cube: text } })
            }}
            onCurve={(channel, index, value, phase) => {
              const finish = draftRef.current.finish ?? identityFinish()
              const curves = finish.curves ?? { r: identityCurve(), g: identityCurve(), b: identityCurve() }
              const keys = channel === "all" ? (["r", "g", "b"] as const) : ([channel] as const)
              const next = { ...curves }
              for (const key of keys) {
                const copy = [...curves[key]] as [number, number, number, number, number]
                copy[index] = value
                next[key] = copy
              }
              slide({ ...draftRef.current, filter: null, finish: { ...finish, curves: next } }, phase)
            }}
            onBand={(key: keyof ColorBands, part, value, phase) => {
              const finish = draftRef.current.finish ?? identityFinish()
              const zero = { hue: 0, sat: 0, light: 0 }
              const bands = finish.bands ?? { red: zero, yellow: zero, green: zero, cyan: zero, blue: zero, magenta: zero }
              slide({ ...draftRef.current, filter: null, finish: { ...finish, bands: { ...bands, [key]: { ...bands[key], [part]: value } } } }, phase)
            }}
            onClear={() => push({ ...draftRef.current, backgroundClear: !draftRef.current.backgroundClear, backgroundPhoto: false })}
            onPhoto={(file) => void onPhoto(file)}
            onCollage={(files, layout) => void onCollage(files, layout)}
            onSheet={() => void onSheet()}
            preview={{ id: loaded?.id ?? null, image: loaded?.framed ?? null }}
            onLibrary={(id, amount) => {
              push({ ...draftRef.current, filter: { id, amount }, finish: identityFinish() })
              const file = cubeFile(id)
              if (!file) return
              void fetch(`/luts/${file}`)
                .then((response) => response.text())
                .then((text) => {
                  rememberLut(id, parseCube(text))
                  setLutTick((tick) => tick + 1)
                })
                .catch(() => undefined)
            }}
            onLibraryAmount={(amount, phase) => {
              const current = draftRef.current.filter
              if (!current) return
              slide({ ...draftRef.current, filter: { ...current, amount } }, phase)
            }}
            onFont={(id) => {
              const texts = draftRef.current.texts.map((text, index) => (index === draftRef.current.texts.length - 1 ? { ...text, font: id } : text))
              push({ ...draftRef.current, texts })
            }}
            onSavePreset={(name) => {
              savePresets(upsertPreset(presets, name, draftRef.current))
            }}
            onApplyPreset={(preset) => {
              const applied = applyStoredPreset(loaded?.faces.length ?? 0, preset.recipe)
              if (applied.notice) setNotice(applied.notice)
              const recipe = { ...applied.recipe, finish: applied.recipe.finish ?? identityFinish() }
              const frameChanged = JSON.stringify(recipe.frame) !== JSON.stringify(draftRef.current.frame)
              if (frameChanged) void reframe(recipe)
              else push(recipe)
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
    const photo = { ...current, framed, faces: detected.faces, person: detected.person, hair: detected.hair, skin: detected.skin }
    loadedRef.current = photo
    setLoaded(photo)
  }
}

type LiveTrack = {
  points: Point[][]
  person: Uint8Array | null
  hair: Uint8Array | null
  maskWidth: number
  maskHeight: number
  missingMs: number
  lastTick: number
  euro: Euro[][][] | null
}

function emptyTrack(): LiveTrack {
  return { points: [], person: null, hair: null, maskWidth: 0, maskHeight: 0, missingMs: 0, lastTick: 0, euro: null }
}

function stepLive(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  detector: { detectForVideo: (source: HTMLVideoElement, timestamp: number) => { faceLandmarks: { x?: number; y?: number }[][] } },
  segmenter: { segmentForVideo: (source: HTMLVideoElement, timestamp: number) => { categoryMask?: { getAsUint8Array: () => Uint8Array; close: () => void } | null } } | null,
  hairSegmenter: {
    segmentForVideo: (
      source: HTMLVideoElement,
      timestamp: number,
    ) => {
      confidenceMasks?: { getAsFloat32Array: () => Float32Array; close: () => void }[] | null
      categoryMask?: { getAsUint8Array: () => Uint8Array; close: () => void } | null
    }
  } | null,
  recipe: Recipe,
  comparing: boolean,
  track: LiveTrack,
  fpsSamples: { current: { t: number; fps: number }[] },
  frameCount: { current: number },
  now: number,
) {
  const dt = track.lastTick === 0 ? 0.016 : Math.max(0.001, (now - track.lastTick) / 1000)
  track.lastTick = now
  fpsSamples.current = [...fpsSamples.current.filter((sample) => now - sample.t <= 500), { t: now, fps: 1 / dt }]
  frameCount.current += 1
  if (frameCount.current % nextDetectInterval(fpsSamples.current, now) === 0) {
    const found = detector.detectForVideo(video, now)
    const raw = (found.faceLandmarks ?? []).slice(0, STUDIO_LIMITS.maxFaces).map((marks) =>
      Array.from({ length: 478 }, (_, index) => ({
        x: (marks[index]?.x ?? 0) * video.videoWidth,
        y: (marks[index]?.y ?? 0) * video.videoHeight,
      })),
    )
    if (raw.length === 0) track.missingMs += dt * 1000
    else {
      track.missingMs = 0
      const smoothed = raw.map((points, index) => smoothPoints(track.euro?.[index] ?? null, points, dt))
      track.euro = smoothed.map((item) => item.state)
      track.points = smoothed.map((item) => item.points)
    }
    const nose = track.points[0]?.[NOSE_TIP]
    if (segmenter && nose && raw.length > 0) {
      const segmented = segmenter.segmentForVideo(video, now)
      const mask = segmented.categoryMask
      if (mask) {
        const categories = new Uint8Array(mask.getAsUint8Array())
        if (categories.length === video.videoWidth * video.videoHeight) {
          track.person = personWeights(categories, video.videoWidth, video.videoHeight, nose.x, nose.y)
          track.maskWidth = video.videoWidth
          track.maskHeight = video.videoHeight
        }
        mask.close()
      }
    }
    if (hairSegmenter && nose && raw.length > 0 && (recipe.hair?.amount ?? 0) > 0) {
      const segmented = hairSegmenter.segmentForVideo(video, now)
      const mask = hairMaskFromResult(video.videoWidth, video.videoHeight, segmented)
      if (mask) track.hair = mask
    }
  }
  const fit = livePreviewSize(video.videoWidth, video.videoHeight)
  const visible = track.points.flatMap((points) => {
    const kept = fadePoints(points, track.missingMs)
    return kept ? [kept] : []
  })
  if (comparing || visible.length === 0) {
    paintVideo(canvas, video, fit.width, fit.height)
    return
  }
  const shared = scaleAdjust(recipe.faces[0] ?? identityFaceAdjust(), faceFade(track.missingMs))
  const image = videoFrame(video, fit.width, fit.height)
  const sx = fit.width / video.videoWidth
  const sy = fit.height / video.videoHeight
  const person = track.person && track.maskWidth > 0 ? scaleMask(track.person, track.maskWidth, track.maskHeight, fit.width, fit.height) : null
  const hair = track.hair && track.maskWidth > 0 ? scaleMask(track.hair, track.maskWidth, track.maskHeight, fit.width, fit.height) : null
  const baked: Recipe = { ...recipe, frame: { turns: 0, flipX: false, crop: null }, faces: visible.map(() => shared) }
  const out = renderCpu(
    image,
    visible.map((points) => ({
      points: points.map((point) => ({ x: point.x * sx, y: point.y * sy })),
      score: 1,
      person,
      adjust: shared,
    })),
    baked,
    hair,
  )
  paintImage(canvas, out)
}

function paintVideo(canvas: HTMLCanvasElement, video: HTMLVideoElement, width: number, height: number) {
  canvas.width = width
  canvas.height = height
  canvas.getContext("2d")?.drawImage(video, 0, 0, width, height)
}

function paintImage(canvas: HTMLCanvasElement, image: Image) {
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0)
}

function videoFrame(video: HTMLVideoElement, width: number, height: number): Image {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("วาดไฟล์ไม่ได้")
  context.drawImage(video, 0, 0, width, height)
  const data = context.getImageData(0, 0, width, height)
  return { width, height, rgba: data.data }
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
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

function renderStill(photo: Loaded, recipe: Recipe) {
  const baked: Recipe = { ...recipe, frame: { turns: 0, flipX: false, crop: null } }
  return renderCpu(photo.framed, renderFaces(photo, recipe), baked, photo.hair, photo.skin)
}

function renderFaces(photo: Loaded, recipe: Recipe): RenderFace[] {
  return photo.faces.map((face, index) => ({
    points: face.points,
    score: face.score,
    person: photo.person,
    adjust: recipe.faces[index] ?? identityFaceAdjust(),
  }))
}

function paint(
  canvas: HTMLCanvasElement,
  glCanvas: HTMLCanvasElement | null,
  stage: HTMLElement | null,
  photo: Loaded,
  recipe: Recipe,
  drag: boolean,
  onSettle: (busy: boolean) => void,
  allowSettle: boolean,
) {
  const started = performance.now()
  const view = stage ? Math.max(stage.clientWidth, stage.clientHeight) * (window.devicePixelRatio || 1) : 0
  const fit = interactivePixelSize(photo.framed.width, photo.framed.height, view)
  const baked: Recipe = { ...recipe, frame: { turns: 0, flipX: false, crop: null } }
  const stamp = shapeStamp(baked)
  const gl = glCanvas?.getContext("webgl2") ?? null
  if (drag && stamp !== heldStamp && heldGrade && heldFaces && gl && glCanvas) {
    paintToken += 1
    onSettle(false)
    if (glCanvas.width !== heldGrade.width) glCanvas.width = heldGrade.width
    if (glCanvas.height !== heldGrade.height) glCanvas.height = heldGrade.height
    drawPreview(gl, heldGrade, gainedField(heldGrade.width, heldGrade.height, heldFaces, baked), heldGrade.width, heldGrade.height)
    glCanvas.classList.remove("invisible")
    notePaint("drag-shape", performance.now() - started)
    return
  }
  const scaled = scaledPhoto(photo, fit.width, fit.height)
  if (!drag && allowSettle && stamp !== heldStamp && heldGrade && needsFull(photo, fit)) {
    heldStamp = stamp
    rasterSlot.current = null
    settleFull(canvas, glCanvas, photo, baked, onSettle)
    notePaint("release", performance.now() - started)
    return
  }
  const raster = prepareRaster(scaled.image, scaled.faces, baked, scaled.hair, scaled.skin, rasterSlot, true)
  if (gl && glCanvas && gradeOnGpu(baked)) {
    if (glCanvas.width !== fit.width) glCanvas.width = fit.width
    if (glCanvas.height !== fit.height) glCanvas.height = fit.height
    if (drawGrade(gl, raster, baked, fit.width, fit.height)) {
      heldGrade = copyCanvas(glCanvas, heldGrade)
      heldFaces = scaled.faces
      heldStamp = stamp
      if (!warpReady) {
        drawPreview(gl, heldGrade, { cols: 1, rows: 1, data: new Float32Array(2) }, fit.width, fit.height)
        warpReady = true
      }
      glCanvas.classList.remove("invisible")
      if (drag) {
        paintToken += 1
        onSettle(false)
      } else if (allowSettle && needsFull(photo, fit)) settleFull(canvas, glCanvas, photo, baked, onSettle)
      else onSettle(false)
      notePaint(drag ? "drag" : "preview", performance.now() - started)
      return
    }
  }
  if (glCanvas) glCanvas.classList.add("invisible")
  const out = renderCpu(scaled.image, scaled.faces, baked, scaled.hair, scaled.skin, rasterSlot)
  blit(canvas, out)
  heldGrade = imageToCanvas(out)
  heldFaces = scaled.faces
  heldStamp = stamp
  if (drag) {
    paintToken += 1
    onSettle(false)
  } else if (allowSettle && needsFull(photo, fit)) settleFull(canvas, glCanvas, photo, baked, onSettle)
  else onSettle(false)
  notePaint(drag ? "drag-cpu" : "preview-cpu", performance.now() - started)
}

const rasterSlot: RasterSlot = { current: null }
const scaledCache = new WeakMap<Uint8ClampedArray, { width: number; height: number; image: Image; hair: Uint8Array | null; skin: Uint8Array | null; faces: RenderFace[] }>()
let paintToken = 0
let heldStamp = ""
let heldGrade: HTMLCanvasElement | null = null
let heldFaces: RenderFace[] | null = null
let warpReady = false
let settleCanvas: HTMLCanvasElement | null = null
let settleGl: HTMLCanvasElement | null = null
let fullStarted = 0
let painter: Worker | null = null

function scaledPhoto(photo: Loaded, width: number, height: number) {
  const hit = scaledCache.get(photo.framed.rgba)
  if (hit && hit.width === width && hit.height === height) return hit
  const image = scaleImage(photo.framed, width, height)
  const sx = width / photo.framed.width
  const sy = height / photo.framed.height
  const person = photo.person ? scaleMask(photo.person, photo.framed.width, photo.framed.height, width, height) : null
  const hair = photo.hair ? scaleMask(photo.hair, photo.framed.width, photo.framed.height, width, height) : null
  const skin = photo.skin ? scaleMask(photo.skin, photo.framed.width, photo.framed.height, width, height) : null
  const faces = photo.faces.map((face) => ({
    points: face.points.map((point) => ({ x: point.x * sx, y: point.y * sy })),
    score: face.score,
    person,
    adjust: identityFaceAdjust(),
  }))
  const scaled = { width, height, image, hair, skin, faces }
  scaledCache.set(photo.framed.rgba, scaled)
  return scaled
}

function shapeStamp(recipe: Recipe): string {
  return JSON.stringify(recipe.faces.map((face) => face.shape)) + JSON.stringify(recipe.liquify ?? [])
}

function gainedField(width: number, height: number, faces: RenderFace[], recipe: Recipe) {
  const stride = Math.max(8, Math.round(Math.max(width, height) / 28))
  return dragField(
    width,
    height,
    faces.map((face, index) => ({
      points: face.points,
      person: face.person,
      shape: scaleShape((recipe.faces[index] ?? face.adjust).shape, shapeGain(interocular(face.points), height)),
    })),
    recipe.liquify,
    stride,
  )
}

function needsFull(photo: Loaded, fit: { width: number; height: number }): boolean {
  return photo.framed.width !== fit.width || photo.framed.height !== fit.height
}

function settleFull(canvas: HTMLCanvasElement, glCanvas: HTMLCanvasElement | null, photo: Loaded, recipe: Recipe, onSettle: (busy: boolean) => void) {
  const id = ++paintToken
  fullStarted = performance.now()
  settleCanvas = canvas
  settleGl = glCanvas
  onSettle(true)
  const rgba = photo.framed.rgba.slice()
  const job: PaintJob = {
    id,
    width: photo.framed.width,
    height: photo.framed.height,
    rgba,
    faces: renderFaces(photo, recipe).map((face) => ({
      points: face.points,
      score: face.score,
      person: face.person ? face.person.slice() : null,
      adjust: face.adjust,
    })),
    recipe,
    hair: photo.hair ? photo.hair.slice() : null,
    skin: photo.skin ? photo.skin.slice() : null,
  }
  const worker = ensureWorker(onSettle)
  if (!worker) {
    const idle = () => {
      if (id !== paintToken) return
      const out = renderCpu(photo.framed, renderFaces(photo, recipe), recipe, photo.hair, photo.skin)
      blit(canvas, out)
      glCanvas?.classList.add("invisible")
      onSettle(false)
      notePaint("full", performance.now() - fullStarted)
    }
    if (typeof requestIdleCallback === "undefined") window.setTimeout(idle, 0)
    else requestIdleCallback(() => idle())
    return
  }
  worker.postMessage(job, [rgba.buffer])
}

function ensureWorker(onSettle: (busy: boolean) => void): Worker | null {
  if (typeof Worker === "undefined") return null
  if (painter) return painter
  try {
    painter = new Worker(new URL("../lib/paint-worker.ts", import.meta.url))
  } catch {
    return null
  }
  painter.onmessage = (event: MessageEvent<PaintReply>) => {
    const reply = event.data
    if (reply.id !== paintToken || !settleCanvas) return
    blit(settleCanvas, { width: reply.width, height: reply.height, rgba: reply.rgba })
    settleGl?.classList.add("invisible")
    onSettle(false)
    notePaint("full", performance.now() - fullStarted)
  }
  painter.onerror = () => onSettle(false)
  return painter
}

function blit(canvas: HTMLCanvasElement, image: Image) {
  const pixels = new Uint8ClampedArray(image.width * image.height * 4)
  pixels.set(image.rgba)
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, image.width, image.height), 0, 0)
}

function copyCanvas(source: HTMLCanvasElement, reuse: HTMLCanvasElement | null): HTMLCanvasElement {
  const canvas = reuse && reuse.width === source.width && reuse.height === source.height ? reuse : document.createElement("canvas")
  if (canvas.width !== source.width) canvas.width = source.width
  if (canvas.height !== source.height) canvas.height = source.height
  canvas.getContext("2d")?.drawImage(source, 0, 0)
  return canvas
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

function movedDrag(photo: Loaded, recipe: Recipe, drag: LayerDrag, x: number, y: number): LayerDrag {
  if (drag.kind === "text") {
    return {
      ...drag,
      textX: drag.textX + ((x - drag.x) / photo.framed.width) * 100,
      textY: drag.textY + ((y - drag.y) / photo.framed.height) * 100,
      x,
      y,
    }
  }
  const sticker = recipe.stickers.find((item) => item.id === drag.id)
  const faceIndex = sticker?.face === "all" ? 0 : (sticker?.face ?? 0)
  const points = photo.faces[faceIndex]?.points
  if (!sticker || !points) return drag
  const span = Math.max(interocular(points), 1)
  if (drag.mode === "scale") {
    const pose = stickerPose(points, { ...sticker, dx: drag.dx, dy: drag.dy, scale: drag.scale, turn: drag.turn })
    const dist = Math.hypot(x - pose.x, y - pose.y)
    return { ...drag, scale: ((dist / span) - 0.12) / 0.28 * 100 }
  }
  if (drag.mode === "rotate") {
    const pose = stickerPose(points, { ...sticker, dx: drag.dx, dy: drag.dy, scale: drag.scale, turn: drag.turn })
    const faceAngle = Math.atan2(points[263].y - points[33].y, points[263].x - points[33].x)
    const pointer = Math.atan2(y - pose.y, x - pose.x)
    return { ...drag, turn: pointer - faceAngle + Math.PI / 2 }
  }
  return { ...drag, dx: drag.dx + (x - drag.x) / span, dy: drag.dy + (y - drag.y) / span, x, y }
}

function ghostFor(photo: Loaded, recipe: Recipe, drag: LayerDrag): Ghost | null {
  if (drag.kind === "text") {
    const text = recipe.texts.find((item) => item.id === drag.id)
    if (!text) return null
    const box = textBox(photo.framed.width, photo.framed.height, { ...text, x: clampMilli(drag.textX, "bipolar"), y: clampMilli(drag.textY, "bipolar") })
    return {
      kind: "text",
      body: text.body,
      x: (box.cx / photo.framed.width) * 100,
      y: (box.cy / photo.framed.height) * 100,
      size: box.fontPx,
      hex: text.hex,
      outline: text.outline,
      shadow: text.shadow,
    }
  }
  const sticker = recipe.stickers.find((item) => item.id === drag.id)
  const faceIndex = sticker?.face === "all" ? 0 : (sticker?.face ?? 0)
  const points = photo.faces[faceIndex]?.points
  if (!sticker || !points) return null
  const pose = stickerPose(points, { ...sticker, dx: drag.dx, dy: drag.dy, scale: clampMilli(drag.scale, "unit"), turn: drag.turn })
  return {
    kind: "sticker",
    stickerKind: sticker.kind,
    x: (pose.x / photo.framed.width) * 100,
    y: (pose.y / photo.framed.height) * 100,
    size: ((pose.size * 2) / photo.framed.width) * 100,
    rotation: pose.rotation,
  }
}

function LayerGhost({ ghost, height }: { ghost: Ghost; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ghost.kind !== "sticker") return
    const canvas = ref.current
    if (!canvas) return
    const size = 96
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext("2d")
    if (!context) return
    const pixels = context.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const localX = (x + 0.5 - size / 2) / (size * 0.46)
        const localY = (y + 0.5 - size / 2) / (size * 0.46)
        if (!stickerContains(ghost.stickerKind, localX, localY)) continue
        const ink = stickerShade(ghost.stickerKind, localX, localY)
        const at = (y * size + x) * 4
        pixels.data[at] = ink.r
        pixels.data[at + 1] = ink.g
        pixels.data[at + 2] = ink.b
        pixels.data[at + 3] = 255
      }
    }
    context.putImageData(pixels, 0, 0)
  }, [ghost])
  if (ghost.kind === "text") {
    return (
      <p
        className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap"
        style={{
          left: `${ghost.x}%`,
          top: `${ghost.y}%`,
          color: ghost.hex,
          fontSize: `${(ghost.size / height) * 100}cqh`,
          WebkitTextStroke: ghost.outline ? "1px #1c2430" : undefined,
          textShadow: ghost.shadow ? "0 2px 4px rgba(28,36,48,0.65)" : undefined,
        }}
      >
        {ghost.body}
      </p>
    )
  }
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute z-20"
      style={{ left: `${ghost.x}%`, top: `${ghost.y}%`, width: `${ghost.size}%`, transform: `translate(-50%, -50%) rotate(${ghost.rotation}rad)` }}
    />
  )
}

function StickerHandles({
  photo,
  recipe,
  id,
  ghost,
  onDown,
  onMove,
  onUp,
}: {
  photo: Loaded
  recipe: Recipe
  id: string
  ghost: Ghost | null
  onDown: (photo: Loaded, kind: "sticker" | "text", id: string, mode: LayerDrag["mode"], x: number, y: number) => void
  onMove: (x: number, y: number) => void
  onUp: () => void
}) {
  const sticker = recipe.stickers.find((item) => item.id === id)
  const faceIndex = sticker?.face === "all" ? 0 : (sticker?.face ?? 0)
  const points = photo.faces[faceIndex]?.points
  if (!sticker || !points) return null
  const pose =
    ghost?.kind === "sticker"
      ? {
          x: (ghost.x / 100) * photo.framed.width,
          y: (ghost.y / 100) * photo.framed.height,
          size: ((ghost.size / 100) * photo.framed.width) / 2,
          rotation: ghost.rotation,
        }
      : stickerPose(points, sticker)
  const up = pose.rotation - Math.PI / 2
  const corner = pose.rotation + Math.PI / 4
  const handles = [
    { mode: "rotate" as const, label: "หมุน", x: pose.x + Math.cos(up) * pose.size * 1.35, y: pose.y + Math.sin(up) * pose.size * 1.35 },
    { mode: "scale" as const, label: "ย่อขยาย", x: pose.x + Math.cos(corner) * pose.size, y: pose.y + Math.sin(corner) * pose.size },
  ]
  return (
    <>
      {handles.map((handle) => (
        <button
          key={handle.mode}
          type="button"
          aria-label={handle.label}
          className="absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#9c3d55] bg-white"
          style={{ left: `${(handle.x / photo.framed.width) * 100}%`, top: `${(handle.y / photo.framed.height) * 100}%` }}
          onPointerDown={(event) => {
            event.stopPropagation()
            const at = layerPoint(event, photo.framed.width, photo.framed.height)
            if (!at) return
            event.currentTarget.setPointerCapture(event.pointerId)
            onDown(photo, "sticker", id, handle.mode, at.x, at.y)
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
            const at = layerPoint(event, photo.framed.width, photo.framed.height)
            if (at) onMove(at.x, at.y)
          }}
          onPointerUp={onUp}
        />
      ))}
    </>
  )
}

function layerPoint(event: { clientX: number; clientY: number; currentTarget: EventTarget & { parentElement: HTMLElement | null } }, width: number, height: number) {
  const box = event.currentTarget.parentElement?.getBoundingClientRect()
  if (!box || box.width === 0 || box.height === 0) return null
  return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height }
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
