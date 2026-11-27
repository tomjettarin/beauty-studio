import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

test("verify runs typecheck, lint, test, and build", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    name: string
    scripts: Record<string, string>
  }
  assert.equal(pkg.name, "beauty-studio")
  assert.equal(pkg.scripts.typecheck, "next typegen && tsc --noEmit")
  assert.equal(pkg.scripts.lint, "eslint --max-warnings=0")
  assert.match(pkg.scripts.test, /^tsx --test /)
  assert.match(pkg.scripts.test, /lib\/scaffold\.test\.ts/)
  assert.equal(pkg.scripts.build, "NEXT_TELEMETRY_DISABLED=1 next build")
  assert.equal(pkg.scripts.verify, "npm run typecheck && npm run lint && npm run test && npm run build")
  assert.match(pkg.scripts.dev, /4327/)
  assert.match(pkg.scripts.start, /4327/)
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")
  assert.equal(layout.includes("LayoutProps"), false)
})
