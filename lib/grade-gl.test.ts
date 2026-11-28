import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createReadStream, existsSync, mkdirSync, readFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"
import esbuild from "esbuild"
import { GRADE_FRAGMENT } from "./grade-gl"

const root = fileURLToPath(new URL("..", import.meta.url))
const chromeBin = existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : "google-chrome"

test("the grade shader blends cached layers and does not contain the face formula", () => {
  assert.equal(GRADE_FRAGMENT.includes("SHAPE_CAP"), false)
  assert.match(GRADE_FRAGMENT, /u_smooth/)
  assert.match(GRADE_FRAGMENT, /u_whiten/)
  assert.match(GRADE_FRAGMENT, /u_lut/)
  assert.match(GRADE_FRAGMENT, /texture\(/)
})

test("a WebGL grade matches the CPU smooth path", async () => {
  const dir = join(tmpdir(), `grade-gl-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const bundlePath = join(dir, "probe.js")
  await esbuild.build({
    absWorkingDir: root,
    entryPoints: ["lib/grade-probe.ts"],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: bundlePath,
  })
  const html = `<!doctype html><meta charset="utf-8"><body><script type="module">
import { probe } from "./probe.js"
try { document.body.textContent = JSON.stringify(probe()) }
catch (error) { document.body.textContent = "ERR " + (error && error.stack ? error.stack : error) }
</script>`
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1")
    if (url.pathname === "/") {
      res.setHeader("content-type", "text/html")
      res.end(html)
      return
    }
    const file = url.pathname === "/probe.js" ? bundlePath : ""
    if (!file) {
      res.statusCode = 404
      res.end()
      return
    }
    res.setHeader("content-type", "text/javascript")
    createReadStream(file).on("error", () => { res.statusCode = 404; res.end() }).pipe(res)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", () => done()))
  const address = server.address()
  const pagePort = typeof address === "object" && address ? address.port : 0
  const chrome = spawn(chromeBin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--remote-debugging-port=0",
    "--remote-allow-origins=*",
    `--user-data-dir=${join(dir, "chrome")}`,
    "about:blank",
  ], { stdio: "ignore" })
  try {
    const debugPort = await debuggingPort(dir)
    const text = await pageText(debugPort, pagePort)
    if (text.startsWith("ERR")) throw new Error(text)
    const result = JSON.parse(text) as { mean: number; max: number }
    assert.ok(result.mean < 8, JSON.stringify(result))
    assert.ok(result.max < 24, JSON.stringify(result))
  } finally {
    chrome.kill()
    await new Promise<void>((done, fail) => server.close((error) => (error ? fail(error) : done())))
  }
})

async function debuggingPort(dir: string): Promise<number> {
  for (let i = 0; i < 50; i++) {
    const portFile = join(dir, "chrome", "DevToolsActivePort")
    if (existsSync(portFile)) {
      const port = Number(readFileSync(portFile, "utf8").split("\n")[0])
      if (port > 0) return port
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error("chrome did not open a debugging port")
}

async function pageText(debugPort: number, pagePort: number): Promise<string> {
  const version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json() as { webSocketDebuggerUrl: string }
  const browser = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((r) => browser.addEventListener("open", () => r(undefined)))
  let id = 0
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  browser.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: { message: string } }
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
  page.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as { id?: number; result?: { result?: { value?: string } }; error?: { message: string } }
    if (!message.id || !pagePending.has(message.id)) return
    const waiter = pagePending.get(message.id)
    pagePending.delete(message.id)
    if (message.error) waiter?.reject(new Error(message.error.message))
    else waiter?.resolve(message.result ?? {})
  })
  const start = Date.now()
  let text = ""
  while (Date.now() - start < 20000) {
    const next = ++pid
    const result = await new Promise<{ result?: { value?: string } }>((resolve, reject) => {
      pagePending.set(next, { resolve, reject })
      page.send(JSON.stringify({ id: next, method: "Runtime.evaluate", params: { expression: "document.body ? document.body.innerText : ''", returnByValue: true } }))
    })
    text = result.result?.value ?? ""
    if (text.startsWith("{") || text.startsWith("ERR")) break
    await new Promise((r) => setTimeout(r, 200))
  }
  await send("Browser.close").catch(() => undefined)
  browser.close()
  if (!text.startsWith("{") && !text.startsWith("ERR")) throw new Error(`probe timed out: ${text}`)
  return text
}
