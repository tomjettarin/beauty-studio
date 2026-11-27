import assert from "node:assert/strict"
import test from "node:test"
import { quietThirdPartyLogs } from "./quiet"

test("mediapipe delegate noise is dropped and a real error is kept", () => {
  const seen: string[] = []
  const original = console.error
  console.error = (...args: unknown[]) => {
    seen.push(args.map((item) => String(item)).join(" "))
  }
  try {
    quietThirdPartyLogs()
    console.error("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.")
    console.error("W1127 face_landmarker_graph.cc:181] Sets FaceBlendshapesGraph acceleration to xnnpack by default.")
    console.error("W1127 gl_context.cc:1136] OpenGL error checking is disabled")
    console.error("W1127 inference_feedback_manager.cc:121] Feedback manager requires a model with a single signature inference. Disabling support for feedback tensors.")
    console.error("โหลดตัวจับหน้าไม่สำเร็จ")
  } finally {
    console.error = original
  }
  assert.deepEqual(seen, ["โหลดตัวจับหน้าไม่สำเร็จ"])
})
