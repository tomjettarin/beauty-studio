import assert from "node:assert/strict"
import test from "node:test"
import { studioView } from "./view"

test("a photo with no face still explains that light and crop work", () => {
  const view = studioView({ hasPhoto: true, faceCount: 0, camera: false, model: "ready", cameraError: false })
  assert.equal(view.headline, "ไม่เจอหน้า แสง สี ครอป และข้อความยังใช้ได้")
  assert.equal(view.panels.skin, false)
  assert.equal(view.facePick, false)
})

test("the camera does not offer per-face picking", () => {
  const view = studioView({ hasPhoto: true, faceCount: 2, camera: true, model: "ready", cameraError: false })
  assert.equal(view.facePick, false)
  assert.equal(view.cameraLine, "กล้องสดแต่งทุกหน้าที่เห็นพร้อมกัน")
  assert.equal(view.panels.skin, true)
})
