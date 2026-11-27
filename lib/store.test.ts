import "fake-indexeddb/auto"
import assert from "node:assert/strict"
import test from "node:test"
import { idbStore, memoryStore } from "./store"

test("indexeddb keeps the first original and misses an unknown id", async () => {
  const store = idbStore()
  await store.put("photo", new Blob(["one"]))
  await store.put("photo", new Blob(["two"]))
  const kept = await store.get("photo")
  assert.equal(await kept?.text(), "one")
  assert.equal(await store.get("missing"), null)
})

test("putting the same id twice does not replace the original bytes", async () => {
  const store = memoryStore()
  await store.put("a", new Blob(["one"]))
  await store.put("a", new Blob(["two"]))
  const blob = await store.get("a")
  assert.equal(await blob?.text(), "one")
})
