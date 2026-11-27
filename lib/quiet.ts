const NOISE = ["TensorFlow Lite", "XNNPACK", "inference_feedback_manager", "FaceBlendshapesGraph", "OpenGL error checking is disabled"]

let installed = false

export function quietThirdPartyLogs() {
  if (installed) return
  installed = true
  for (const method of ["error", "warn"] as const) {
    const original = console[method].bind(console)
    console[method] = (...args: unknown[]) => {
      const text = args.map((item) => String(item)).join(" ")
      if (NOISE.some((bit) => text.includes(bit))) return
      original(...args)
    }
  }
}
