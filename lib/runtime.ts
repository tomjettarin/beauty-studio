export type Euro = { minCutoff: number; beta: number; value: number | null }

export function modelDecision(actualBytes: number, expectedBytes: number, retried: boolean): "ok" | "retry" | "fail" {
  if (actualBytes === expectedBytes) return "ok"
  return retried ? "fail" : "retry"
}

export function nextDetectInterval(samples: { t: number; fps: number }[], now: number): 1 | 2 {
  const recent = samples.filter((sample) => now - sample.t <= 500 && now - sample.t >= 0)
  if (recent.length > 0 && recent.every((sample) => sample.fps < 24)) return 2
  return 1
}

export function stepEuro(state: Euro, sample: number, dt: number): Euro {
  if (state.value === null) return { ...state, value: sample }
  const derivative = dt > 0 ? (sample - state.value) / dt : 0
  const cutoff = state.minCutoff + state.beta * Math.abs(derivative)
  const tau = 1 / (2 * Math.PI * cutoff)
  const alpha = dt <= 0 ? 1 : dt / (dt + tau)
  return { ...state, value: alpha * sample + (1 - alpha) * state.value }
}

export function faceFade(missingMs: number): number {
  if (missingMs <= 0) return 1
  if (missingMs >= 150) return 0
  return 1 - missingMs / 150
}
