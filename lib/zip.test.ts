import assert from "node:assert/strict"
import test from "node:test"
import { unzipFiles, zipFiles } from "./zip"

test("a zip round trip keeps the file name and bytes", () => {
  const data = new Uint8Array([1, 2, 3, 4])
  const zipped = zipFiles([{ name: "studio.png", data }])
  const files = unzipFiles(zipped)
  assert.deepEqual(files["studio.png"], data)
})
