import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"
import { createCanvas, loadImage } from "@napi-rs/canvas"
import esbuild from "esbuild"
import { renderCpu, type Image } from "./composite"
import { MIN_FACE_FRACTION } from "./face-locate"
import { skinMask } from "./mask"
import { NOSE_TIP, interocular, type Point } from "./topology"
import { emptyRecipe, identityFaceAdjust } from "./types"
import { displacementAt } from "./warp"

const root = fileURLToPath(new URL("..", import.meta.url))
const chromeBin = existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : "google-chrome"

test("a face 2.5% of the frame is found, mapped, and edited only on the face", async () => {
  const face = await loadImage(fileURLToPath(new URL("../fixtures/face.jpg", import.meta.url)))
  const height = 960
  const width = 720
  const faceH = Math.round(height * MIN_FACE_FRACTION)
  const faceW = Math.round(faceH * (face.width / face.height))
  const places = [
    [6, 6],
    [width - faceW - 6, height - faceH - 6],
  ]
  const scene = createCanvas(width, height)
  const pen = scene.getContext("2d")
  pen.fillStyle = "#7f96a8"
  pen.fillRect(0, 0, width, height)
  pen.fillStyle = "#d9c7a8"
  pen.fillRect(0, Math.round(height * 0.62), width, height)
  for (const [x, y] of places) pen.drawImage(face, x ?? 0, y ?? 0, faceW, faceH)
  const dir = join(tmpdir(), `small-face-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const scenePath = join(dir, "scene.png")
  writeFileSync(scenePath, scene.toBuffer("image/png"))
  const bundlePath = join(dir, "probe.js")
  await esbuild.build({
    absWorkingDir: root,
    entryPoints: ["lib/face-probe.ts"],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: bundlePath,
  })
  const server = await listen(scenePath, bundlePath)
  const chrome = spawn(chromeBin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    `--remote-debugging-port=0`,
    "--remote-allow-origins=*",
    `--user-data-dir=${join(dir, "chrome")}`,
    "about:blank",
  ], { stdio: "ignore" })
  try {
    const port = await debuggingPort(chrome.pid ?? 0)
    const faces = await runProbe(port, server.port)
    assert.equal(faces.length, 2, JSON.stringify(faces.map((item) => item.points[NOSE_TIP])))
    for (const [x, y] of places) {
      const cx = (x ?? 0) + faceW / 2
      const cy = (y ?? 0) + faceH / 2
      const hit = faces.find((item) => {
        const nose = point(item.points, NOSE_TIP)
        return Math.hypot(nose.x - cx, nose.y - cy) < faceH * 0.5
      })
      assert.ok(hit, `no nose near ${cx},${cy}`)
      const marks = hit.points.map(([px, py]) => ({ x: px ?? 0, y: py ?? 0 }))
      const iod = interocular(marks)
      assert.ok(iod > faceW * 0.15 && iod < faceW * 1.2, `interocular ${iod}`)
      const mask = skinMask(width, height, marks, iod)
      let inside = 0
      let outside = 0
      const x0 = (x ?? 0) - faceW
      const y0 = (y ?? 0) - faceH
      const x1 = (x ?? 0) + faceW * 2
      const y1 = (y ?? 0) + faceH * 2
      for (let py = 0; py < height; py += 2) {
        for (let px = 0; px < width; px += 2) {
          const on = (mask[py * width + px] ?? 0) > 0
          if (px >= x0 && px < x1 && py >= y0 && py < y1) {
            if (on) inside += 1
          } else if (on) outside += 1
        }
      }
      assert.ok(inside > 0)
      assert.equal(outside, 0)
      const shape = identityFaceAdjust().shape
      shape.cheek = 40
      const far = displacementAt(2, 2, marks, shape)
      assert.ok(Math.abs(far.dx) < 0.2 && Math.abs(far.dy) < 0.2)
    }
    const original = canvasImage(scene)
    const recipe = emptyRecipe()
    const rendered = renderCpu(original, faces.map((item) => {
      const adjust = identityFaceAdjust()
      adjust.makeup.lip.amount = 100
      adjust.makeup.lip.hex = "#9c1230"
      adjust.shape.cheek = 40
      return { points: item.points.map(([px, py]) => ({ x: px ?? 0, y: py ?? 0 })), adjust, score: item.score, person: null }
    }), recipe, null)
    let faceChanged = 0
    let outsideChanged = 0
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (pixel(original, x, y).join(",") === pixel(rendered, x, y).join(",")) continue
        const onFace = places.some(([px, py]) => x >= (px ?? 0) - faceW && x < (px ?? 0) + faceW * 2 && y >= (py ?? 0) - faceH && y < (py ?? 0) + faceH * 2)
        if (onFace) faceChanged += 1
        else outsideChanged += 1
      }
    }
    assert.ok(faceChanged > 0, "the edit missed the small face")
    assert.equal(outsideChanged, 0)
    const first = places[0] ?? [0, 0]
    const box = { x: Math.max(0, (first[0] ?? 0) - 8), y: Math.max(0, (first[1] ?? 0) - 8), width: faceW + 16, height: faceH + 16 }
    const artifacts = "/opt/cursor/artifacts"
    mkdirSync(artifacts, { recursive: true })
    await writeCrop(readFileSync(scenePath), box, join(artifacts, "small-face-before.png"), join(artifacts, "small-face-before-x8.png"))
    await writeCrop(pngFromImage(rendered), box, join(artifacts, "small-face-after.png"), join(artifacts, "small-face-after-x8.png"))
  } finally {
    await closeChrome(chrome)
    await new Promise<void>((done) => server.server.close(() => done()))
  }
})

function point(points: number[][], index: number): Point {
  const pair = points[index] ?? [0, 0]
  return { x: pair[0] ?? 0, y: pair[1] ?? 0 }
}

function canvasImage(scene: { width: number; height: number; getContext(kind: "2d"): { getImageData(sx: number, sy: number, sw: number, sh: number): { data: ArrayLike<number> } } }): Image {
  const data = scene.getContext("2d").getImageData(0, 0, scene.width, scene.height)
  return { width: scene.width, height: scene.height, rgba: Uint8ClampedArray.from(data.data) }
}

function pixel(image: Image, x: number, y: number): [number, number, number] {
  const i = (y * image.width + x) * 4
  return [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0]
}

function pngFromImage(image: Image): Buffer {
  const canvas = createCanvas(image.width, image.height)
  const ctx = canvas.getContext("2d")
  const data = ctx.getImageData(0, 0, image.width, image.height)
  data.data.set(image.rgba)
  ctx.putImageData(data, 0, 0)
  return canvas.toBuffer("image/png")
}

async function writeCrop(png: Buffer, box: { x: number; y: number; width: number; height: number }, dest: string, scaled: string) {
  const image = await loadImage(png)
  const canvas = createCanvas(box.width, box.height)
  canvas.getContext("2d").drawImage(image, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height)
  writeFileSync(dest, canvas.toBuffer("image/png"))
  const big = createCanvas(box.width * 8, box.height * 8)
  const pen = big.getContext("2d")
  pen.imageSmoothingEnabled = false
  pen.drawImage(canvas, 0, 0, box.width * 8, box.height * 8)
  writeFileSync(scaled, big.toBuffer("image/png"))
}

async function listen(scenePath: string, bundlePath: string): Promise<{ server: Server; port: number }> {
  const publicDir = resolve(root, "public")
  const html = `<!doctype html><meta charset="utf-8"><body><script type="module">
import { probe } from "./probe.js"
try {
  const img = new Image()
  img.src = "./scene.png"
  await img.decode()
  const canvas = document.createElement("canvas")
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext("2d")
  ctx.drawImage(img, 0, 0)
  document.body.textContent = JSON.stringify(await probe(canvas))
} catch (error) {
  document.body.textContent = "ERR " + (error && error.stack ? error.stack : error)
}
</script>`
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1")
    if (url.pathname === "/") {
      res.setHeader("content-type", "text/html")
      res.end(html)
      return
    }
    const file = url.pathname === "/probe.js" ? bundlePath : url.pathname === "/scene.png" ? scenePath : join(publicDir, url.pathname)
    const safe = resolve(file)
    if (!safe.startsWith(resolve(publicDir)) && safe !== resolve(bundlePath) && safe !== resolve(scenePath)) {
      res.statusCode = 404
      res.end()
      return
    }
    res.setHeader("content-type", safe.endsWith(".wasm") ? "application/wasm" : safe.endsWith(".js") ? "text/javascript" : "application/octet-stream")
    createReadStream(safe).on("error", () => { res.statusCode = 404; res.end() }).pipe(res)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", () => done()))
  const address = server.address()
  const port = typeof address === "object" && address ? address.port : 0
  return { server, port }
}

async function debuggingPort(pid: number): Promise<number> {
  const dir = join(tmpdir(), `small-face-${process.pid}`, "chrome")
  for (let i = 0; i < 50; i++) {
    const portFile = join(dir, "DevToolsActivePort")
    if (existsSync(portFile)) {
      const port = Number(readFileSync(portFile, "utf8").split("\n")[0])
      if (port > 0) return port
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error(`chrome did not open a debugging port (pid ${pid})`)
}

async function runProbe(debugPort: number, pagePort: number): Promise<Array<{ score: number; points: number[][] }>> {
  const version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json() as { webSocketDebuggerUrl: string }
  const browser = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((r) => browser.addEventListener("open", () => r(undefined)))
  let id = 0
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  browser.addEventListener("message", (ev) => {
    const message = JSON.parse(String(ev.data)) as { id?: number; result?: unknown; error?: { message: string } }
    if (!message.id || !pending.has(message.id)) return
    const waiter = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) waiter?.reject(new Error(message.error.message))
    else waiter?.resolve(message.result)
  })
  const send = (method: string, params: Record<string, unknown> = {}) => new Promise((resolve, reject) => {
    const next = ++id
    pending.set(next, { resolve, reject })
    browser.send(JSON.stringify({ id: next, method, params }))
  })
  const created = await send("Target.createTarget", { url: `http://127.0.0.1:${pagePort}/` }) as { targetId: string }
  await new Promise((r) => setTimeout(r, 200))
  const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json() as Array<{ id: string; webSocketDebuggerUrl: string }>
  const page = new WebSocket(list.find((item) => item.id === created.targetId)?.webSocketDebuggerUrl ?? "")
  await new Promise((r) => page.addEventListener("open", () => r(undefined)))
  let pid = 0
  const pagePending = new Map<number, { resolve: (value: { result?: { value?: string } }) => void; reject: (error: Error) => void }>()
  page.addEventListener("message", (ev) => {
    const message = JSON.parse(String(ev.data)) as { id?: number; result?: { result?: { value?: string } }; error?: { message: string } }
    if (!message.id || !pagePending.has(message.id)) return
    const waiter = pagePending.get(message.id)
    pagePending.delete(message.id)
    if (message.error) waiter?.reject(new Error(message.error.message))
    else waiter?.resolve(message.result ?? {})
  })
  const start = Date.now()
  let text = ""
  while (Date.now() - start < 45000) {
    const next = ++pid
    const result = await new Promise<{ result?: { value?: string } }>((resolve, reject) => {
      pagePending.set(next, { resolve, reject })
      page.send(JSON.stringify({ id: next, method: "Runtime.evaluate", params: { expression: "document.body ? document.body.innerText : ''", returnByValue: true } }))
    })
    text = result.result?.value ?? ""
    if (text.startsWith("[") || text.startsWith("ERR")) break
    await new Promise((r) => setTimeout(r, 300))
  }
  await send("Browser.close").catch(() => undefined)
  if (text.startsWith("ERR")) throw new Error(text)
  if (!text.startsWith("[")) throw new Error(`probe timed out: ${text}`)
  return JSON.parse(text) as Array<{ score: number; points: number[][] }>
}

async function closeChrome(chrome: ReturnType<typeof spawn>) {
  chrome.kill()
  await new Promise((r) => setTimeout(r, 100))
}
