import assert from "node:assert/strict"
import test from "node:test"
import { faceFade, modelDecision, nextDetectInterval, stepEuro } from "./runtime"

test("a bad model is fetched once more and then fails", () => {
  assert.equal(modelDecision(10, 10, false), "ok")
  assert.equal(modelDecision(9, 10, false), "retry")
  assert.equal(modelDecision(9, 10, true), "fail")
})

test("a face missing for 150 ms is fully gone", () => {
  assert.equal(faceFade(0), 1)
  assert.equal(faceFade(150), 0)
  assert.equal(faceFade(75), 0.5)
})

test("fps under 24 for half a second detects every other frame", () => {
  assert.equal(nextDetectInterval([{ t: 0, fps: 20 }, { t: 400, fps: 18 }], 500), 2)
  assert.equal(nextDetectInterval([{ t: 0, fps: 30 }], 500), 1)
})

test("the first euro sample is kept and a repeat stays put", () => {
  const first = stepEuro({ minCutoff: 1.2, beta: 0.04, value: null }, 3, 0.016)
  assert.equal(first.value, 3)
  const second = stepEuro(first, 3, 0.016)
  assert.equal(second.value, 3)
})
