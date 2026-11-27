import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import test from "node:test"

test("the lockfile does not ship sharp or libvips", () => {
  const lock = readFileSync(new URL("../package-lock.json", import.meta.url), "utf8")
  assert.equal(lock.includes("@img/sharp-libvips"), false)
  assert.equal(lock.includes("registry.npmjs.org/sharp"), false)
  const resolved = createRequire(import.meta.url).resolve("sharp")
  assert.match(resolved, /stubs\/sharp\/index\.js$/)
})
