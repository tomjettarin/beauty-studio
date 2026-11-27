import assert from "node:assert/strict"
import test from "node:test"
import { memoryStore } from "./store"

test("putting the same id twice does not replace the original bytes", async () => {
  const store = memoryStore()
  await store.put("a", new Blob(["one"]))
  await store.put("a", new Blob(["two"]))
  const blob = await store.get("a")
  assert.equal(await blob?.text(), "one")
})
