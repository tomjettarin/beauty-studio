import assert from "node:assert/strict"
import test from "node:test"
import { PREVIEW_FRAGMENT, dequantize, quantize } from "./gl"

test("the preview shader samples a field and does not contain the face formula", () => {
  assert.equal(PREVIEW_FRAGMENT.includes("0.18"), false)
  assert.equal(PREVIEW_FRAGMENT.includes("SHAPE_CAP"), false)
  assert.match(PREVIEW_FRAGMENT, /texture\(/)
  assert.match(PREVIEW_FRAGMENT, /texelFetch\(/)
  assert.ok(Math.abs(dequantize(quantize(12.5)) - 12.5) < 0.02)
  assert.ok(Math.abs(dequantize(quantize(0)) ) < 0.02)
})
