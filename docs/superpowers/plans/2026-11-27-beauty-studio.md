# ห้องแต่งรูป Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** สร้างห้องแต่งรูปที่เป็นแอปของตัวเอง ที่ `/` สำหรับใช้เองคนเดียว แต่งผิว โครงหน้า เมคอัพ แสง ฉาก ข้อความ และสติกเกอร์บนเครื่องนี้ ทั้งรูปนิ่งและกล้องสด โดยสูตรเอกลักษณ์ได้ภาพเดิมทุกพิกเซล

**Architecture:** ตัวเลขทั้งหมดอยู่ใน TypeScript ที่เทสต์ด้วย `node:test` WebGL2 ใช้เฉพาะพรีวิวและกล้อง โดยสุ่มกริดระยะดึงจาก `warpField` ไม่ได้คำนวณการดึงเอง การส่งออกใช้ `renderCpu` ที่ความละเอียดหลังเฟรม

**Tech Stack:** Next.js 16.4.6, React 19.3.0, Tailwind 4.3.3, TypeScript strict, ESLint, `tsx --test`, `@mediapipe/tasks-vision`, WebGL2, IndexedDB, Cache Storage

**Spec:** `docs/superpowers/specs/2026-11-27-beauty-studio-design.md`

## Global Constraints

- ผู้ใช้ยืนยันสเปก แผน และให้ห้องนี้อยู่รีโปของตัวเองแล้ว
- รูป วิดีโอ และเฟรมกล้องห้ามถูกอัปโหลด ไม่มีตัววัดสถิติ ไม่มี API ปัญญาประดิษฐ์ที่ต้องจ่ายเงิน
- ห้ามก็อปไฟล์จากโปรเจกต์ GPL รวมถึง FaceStudio และห้ามก็อปซอร์สจากรีโปที่ไม่มีสัญญาอนุญาต ดีเพนเดนซีต้องเป็น MIT, Apache หรือ BSD และบันทึกใน `THIRD_PARTY_NOTICES.md`
- ห้ามใส่ GFPGAN, Real-ESRGAN, BiSeNet ในรอบนี้
- ห้ามทิ้ง TODO, สตับ หรือเพลสโฮลเดอร์ในโค้ดที่ส่ง ห้ามใช้ `any` และห้ามปิดกฎลินต์โดยไม่มีเหตุผลที่เขียนไว้
- ค่าเอกลักษณ์ของ `skin.texture` คือ 100 ค่าเอกลักษณ์ของปริมาณอื่นคือ 0
- `STUDIO_LIMITS` และ `SHAPE_CAP` ใช้ตัวเลขจากสเปกตรง ๆ
- ทุกไฟล์เทสต์ใหม่ต้องถูกใส่ในสคริปต์ `test` ของ `package.json` ในคอมมิตเดียวกับไฟล์นั้น
- รันเทสต์ด้วย `npm test` คำสั่งย่อยในแต่ละงานใช้ `npx tsx --test <ไฟล์>`
- ข้อความปุ่มและประโยคบนจอใช้ข้อความในสเปกเท่านั้น
- พอร์ตพัฒนาคือ 4327

## Review Focus

กรณีที่สเปกบอกผลที่คนใช้คาดไว้ และเทสต์ต้องไปปักไว้ที่งานเจ้าของโค้ด:

- สูตรเอกลักษณ์ รวมเท็กซ์เจอร์ 100 และฟิลด์อื่น 0 ต้องได้พิกเซลเดิมทั้งใบ ปักที่งาน 11
- จุดที่น้ำหนักมาสก์คนเป็น 0 ต้องได้ระยะดึง 0 แม้สไลเดอร์ตาจะเป็น +50 ปักที่งาน 6
- รูปนิ่งสองหน้า แก้หน้า 0 แล้วหน้า 1 ต้องไม่เปลี่ยน ปักที่งาน 2 และงาน 11
- รูปที่ทิศ EXIF สลับแกน ต้องถูกจัดให้ตั้งก่อนจับหน้า ปักที่งาน 14
- ไฟล์ส่งออกต้องมีขนาดของภาพหลังเฟรม ไม่ใช่ด้านยาว 1280 ของพรีวิว ปักที่งาน 16

---

### Task 0: โครงแอปและการตรวจอัตโนมัติ

**Files:**
- Create: แอป Next.js ที่รากรีโป, `package.json`, `.github/workflows/verify.yml`, `README.md`, `AGENTS.md`, `THIRD_PARTY_NOTICES.md`
- Test: `lib/scaffold.test.ts`

- [ ] **Step 1: Write the failing test**

เทสต์อ่าน `package.json` แล้วล็อกชื่อ `beauty-studio`, สคริปต์ `typecheck`, `lint`, `test`, `build`, `verify` และพอร์ต `4327`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/scaffold.test.ts`
Expected: FAIL เพราะสคริปต์ยังไม่ครบ

- [ ] **Step 3: Scaffold**

Next.js App Router, TypeScript `strict`, ESLint, Tailwind พอร์ตพัฒนา 4327 สคริปต์ `verify` รัน typecheck แล้ว lint แล้ว test แล้ว build ใส่เวิร์กโฟลว์ GitHub Actions ที่รัน `npm run verify` ทุก push และทุก pull request แม้โฮสต์ของรีโปจะไม่รัน Actions ก็ตาม

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run verify`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json app public tsconfig.json next.config.ts eslint.config.mjs .gitignore README.md AGENTS.md THIRD_PARTY_NOTICES.md .github lib/scaffold.test.ts docs .agents
git commit -m "chore: scaffold the studio app and its verify script"
```

### Task 1: ค่าคงที่และสูตรเอกลักษณ์

**Files:**
- Create: `lib/types.ts`
- Test: `lib/types.test.ts`
- Modify: `package.json` สคริปต์ `test`

**Interfaces:**
- Consumes: ไม่มี
- Produces: `FaceAdjust`, `Recipe`, `Crop`, `AnchorName`, `Milli`, `STUDIO_LIMITS`, `SHAPE_CAP`, `SKIN_MID_KEEP_AT_100`, `LIP_HEX`, `BLUSH_HEX`, `SHADOW_HEX`, `identityFaceAdjust()`, `emptyRecipe()`, `clampMilli(value: number, kind: "unit" | "bipolar"): number`

`LIP_HEX` คือ `#C45C6A`, `BLUSH_HEX` คือ `#E39A8D`, `SHADOW_HEX` คือ `#8E6B86`, `SKIN_MID_KEEP_AT_100` คือ `0.15`

- [ ] **Step 1: Write the failing test**

```ts
test("identity texture is 100 and every other amount is 0", () => {
  const face = identityFaceAdjust()
  assert.equal(face.skin.texture, 100)
  assert.equal(face.skin.smooth, 0)
  assert.equal(face.skin.even, 0)
  assert.equal(face.shape.eye, 0)
  assert.equal(face.shape.jaw, 0)
  assert.equal(face.makeup.lip.hex, "#C45C6A")
  assert.equal(face.makeup.lip.amount, 0)
  const recipe = emptyRecipe()
  assert.deepEqual(recipe.faces, [])
  assert.equal(recipe.backgroundBlur, 0)
  assert.equal(recipe.light.exposure, 0)
  assert.equal(recipe.frame.turns, 0)
  assert.equal(recipe.frame.crop, null)
})

test("clampMilli keeps unit in 0..100 and bipolar in -50..50", () => {
  assert.equal(clampMilli(140, "unit"), 100)
  assert.equal(clampMilli(-4, "unit"), 0)
  assert.equal(clampMilli(80, "bipolar"), 50)
  assert.equal(clampMilli(-80, "bipolar"), -50)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/types.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement the types and the two functions in `lib/types.ts`**

ใส่ `STUDIO_LIMITS` และ `SHAPE_CAP` ตามบล็อกในสเปก รวม `previewLongEdge: 1280`, `jpegQuality: 0.92`, `maxFaces: 4`, `eye: 0.18` เพิ่ม `lib/types.test.ts` ในสคริปต์ `test` ของ `package.json`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/types.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/types.ts lib/types.test.ts package.json
git commit -m "feat: lock the studio recipe identity values"
```

### Task 2: ประวัติ การเขียนรายหน้า และพรีเซ็ต

**Files:**
- Create: `lib/recipe.ts`
- Test: `lib/recipe.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Recipe`, `FaceAdjust`, `identityFaceAdjust`, `emptyRecipe`, `STUDIO_LIMITS` จาก `lib/types.ts`
- Produces:
  - `fillFacesIfEmpty(recipe: Recipe, count: number): Recipe`
  - `resetFaces(recipe: Recipe, count: number): Recipe`
  - `writeFace(recipe: Recipe, target: number | "all", face: FaceAdjust): Recipe`
  - `type History = { past: Recipe[]; present: Recipe; future: Recipe[] }`
  - `commit(history: History, next: Recipe): History`
  - `undo(history: History): History`
  - `redo(history: History): History`
  - `type Preset = { name: string; recipe: Recipe }`
  - `upsertPreset(presets: Preset[], name: string, recipe: Recipe): Preset[]`
  - `applyStoredPreset(faceCount: number, preset: Recipe): { recipe: Recipe; notice: string | null }`

- [ ] **Step 1: Write the failing test**

```ts
test("writing one still face does not change the other", () => {
  const base = fillFacesIfEmpty(emptyRecipe(), 2)
  const changed = writeFace(base, 0, { ...base.faces[0], shape: { ...base.faces[0].shape, jaw: 10 } })
  assert.equal(changed.faces[0].shape.jaw, 10)
  assert.equal(changed.faces[1].shape.jaw, 0)
})

test("history keeps at most 50 undo steps", () => {
  let history: History = { past: [], present: emptyRecipe(), future: [] }
  for (let i = 0; i < 51; i++) {
    history = commit(history, { ...emptyRecipe(), backgroundBlur: i })
  }
  assert.equal(history.past.length, 50)
  assert.equal(history.present.backgroundBlur, 50)
  assert.deepEqual(history.future, [])
})

test("a preset with mismatched differing faces broadcasts the first face", () => {
  const preset = fillFacesIfEmpty(emptyRecipe(), 2)
  preset.faces[0] = { ...preset.faces[0], shape: { ...preset.faces[0].shape, eye: 6 } }
  preset.faces[1] = { ...preset.faces[1], shape: { ...preset.faces[1].shape, eye: 20 } }
  const applied = applyStoredPreset(3, preset)
  assert.equal(applied.notice, "ลุคนี้จำหน้าไว้คนละจำนวน ใช้ค่าหน้าแรกกับทุกหน้า")
  assert.equal(applied.recipe.faces.length, 3)
  assert.ok(applied.recipe.faces.every((face) => face.shape.eye === 6))
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/recipe.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/recipe.ts`**

`commit` เคลียร์ `future` และเมื่อ `past` ยาว 50 ให้ทิ้งตัวหน้าสุดก่อนดัน `present` เข้าไป `undo` ที่ `past` ว่างคืนค่าเดิม `upsertPreset` ทับชื่อเดิม ปฏิเสธชื่อว่างหรือชื่อยาวเกิน `STUDIO_LIMITS.maxPresetName` โดยคืนอาร์เรย์เดิม และไม่ให้ยาวเกิน `maxPresets` โดยไม่เพิ่มตัวใหม่เมื่อเต็มและชื่อไม่ซ้ำ `applyStoredPreset` กระจายก้อนเดียวเมื่อทุกก้อนเท่ากันหรือมีก้อนเดียว และใช้ข้อความด้านบนเมื่อก้อนต่างกันและจำนวนหน้าไม่ตรง ฟิลด์ระดับภาพถูกคัดลอกเสมอ

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/recipe.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/recipe.ts lib/recipe.test.ts package.json
git commit -m "feat: keep per-face edits, history, and presets"
```

### Task 3: ลุคสี่แบบ

**Files:**
- Create: `lib/looks.ts`
- Test: `lib/looks.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Recipe`, `writeFace`, `identityFaceAdjust` 
- Produces: `type LookId = "off" | "natural" | "studio" | "glam"` และ `applyLook(recipe: Recipe, look: LookId, target: number | "all"): Recipe`

- [ ] **Step 1: Write the failing test**

```ts
test("natural writes its fields and leaves jaw, stickers, and contrast alone", () => {
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.stickers = [{ id: "s", anchor: "nose", dx: 0, dy: 0, scale: 40, face: "all" }]
  recipe.light.contrast = 12
  const next = applyLook(recipe, "natural", "all")
  assert.equal(next.faces[0].skin.smooth, 28)
  assert.equal(next.faces[0].skin.texture, 80)
  assert.equal(next.faces[0].skin.even, 18)
  assert.equal(next.faces[0].shape.eye, 6)
  assert.equal(next.faces[0].shape.jaw, 0)
  assert.equal(next.faces[0].makeup.teeth, 20)
  assert.equal(next.light.exposure, 4)
  assert.equal(next.light.contrast, 12)
  assert.equal(next.stickers.length, 1)
})

test("off returns the targeted face to identity without deleting text", () => {
  const recipe = applyLook(fillFacesIfEmpty(emptyRecipe(), 1), "glam", "all")
  recipe.backgroundBlur = 12
  recipe.texts = [{ id: "t", body: "ก", x: 0, y: 0, size: 10, hex: "#111111" }]
  const next = applyLook(recipe, "off", "all")
  assert.equal(next.faces[0].skin.smooth, 0)
  assert.equal(next.faces[0].skin.texture, 100)
  assert.equal(next.faces[0].shape.eye, 0)
  assert.equal(next.light.exposure, 0)
  assert.equal(next.backgroundBlur, 0)
  assert.equal(next.texts.length, 1)
})
```

เพิ่มเทสต์ว่า `studio` และ `glam` เขียนตัวเลขทุกตัวตามสเปก และ `target` 0 ไม่เขียนหน้า 1

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/looks.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `applyLook` ใน `lib/looks.ts`**

ใช้ตัวเลขลุคจากสเปกตรง ๆ `glam` ไม่ตั้ง `backgroundBlur`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/looks.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/looks.ts lib/looks.test.ts package.json
git commit -m "feat: add the four studio looks"
```

### Task 4: ดัชนีจุดบนใบหน้า

**Files:**
- Create: `lib/topology.ts`
- Test: `lib/topology.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: ไม่มี
- Produces: `FACE_OVAL`, `LEFT_EYE`, `RIGHT_EYE`, `OUTER_LIP`, `INNER_LIP`, `LEFT_BROW`, `RIGHT_BROW` เป็น `readonly number[]`, ค่าคงที่ `IRIS_LEFT = 468`, `IRIS_RIGHT = 473`, `NOSE_LEFT = 98`, `NOSE_RIGHT = 327`, `CHIN = 152`, `FOREHEAD = 10`, `LEFT_CHEEK = 50`, `RIGHT_CHEEK = 280`, `LEFT_JAW = 172`, `RIGHT_JAW = 397`, `LEFT_EYE_OUTER = 33`, `RIGHT_EYE_OUTER = 263`, `type Point = { x: number; y: number }`, `interocular(points: Point[]): number`, `mouthCenter(points: Point[]): Point`, `mouthHeight(points: Point[]): number`

ลำดับวงรีหน้าและวงตา ปาก คิ้ว ใช้รายการในสเปกตรง ๆ ห้ามสลับลำดับ

- [ ] **Step 1: Write the failing test**

```ts
test("face oval is the 36-point MediaPipe ring", () => {
  assert.equal(FACE_OVAL.length, 36)
  assert.equal(FACE_OVAL[0], 10)
  assert.equal(FACE_OVAL[35], 109)
  assert.ok(FACE_OVAL.every((index) => index >= 0 && index <= 477))
})

test("interocular is the distance from point 33 to point 263", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[33] = { x: 10, y: 0 }
  points[263] = { x: 50, y: 0 }
  assert.equal(interocular(points), 40)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/topology.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/topology.ts`**

`mouthCenter` คือกึ่งกลางจุด 13 กับ 14 `mouthHeight` คือระยะระหว่างสองจุดนั้น

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/topology.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/topology.ts lib/topology.test.ts package.json
git commit -m "feat: pin the face landmark rings"
```

### Task 5: มาสก์ผิวที่กันตา ปาก คิ้ว และรูจมูก

**Files:**
- Create: `lib/mask.ts`
- Test: `lib/mask.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: ดัชนีจาก `lib/topology.ts`, `Point`
- Produces:
  - `rasterPolygon(width: number, height: number, polygon: Point[]): Uint8Array`
  - `skinMask(width: number, height: number, points: Point[], interocularPx: number): Uint8Array`

มาสก์เป็นแถวหลัก `index = y * width + x` ค่า 0 ถึง 255 ด้านในโพลิกอนเป็น 255 งานนี้ยังไม่เบลอขอบ การเบลอขอบทำใน `renderCpu` ด้วยซิกมาตามสเปก โดยฟังก์ชัน `feather(mask: Uint8Array, width: number, height: number, sigmaPx: number): Uint8Array` ที่ผลิตในงานเดียวกัน

- [ ] **Step 1: Write the failing test**

```ts
test("a pixel inside the eye ring is outside the skin mask", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 16, y: 16 }))
  FACE_OVAL.forEach((index, i) => {
    const angle = (i / FACE_OVAL.length) * Math.PI * 2
    points[index] = { x: 16 + Math.cos(angle) * 14, y: 16 + Math.sin(angle) * 14 }
  })
  LEFT_EYE.forEach((index, i) => {
    const angle = (i / LEFT_EYE.length) * Math.PI * 2
    points[index] = { x: 8 + Math.cos(angle) * 3, y: 8 + Math.sin(angle) * 3 }
  })
  for (const index of [...RIGHT_EYE, ...OUTER_LIP, ...INNER_LIP, ...LEFT_BROW, ...RIGHT_BROW]) {
    points[index] = { x: 1, y: 1 }
  }
  points[98] = { x: 1, y: 1 }
  points[327] = { x: 1, y: 1 }
  const mask = skinMask(32, 32, points, 20)
  assert.equal(mask[8 * 32 + 8], 0)
  assert.ok(mask[16 * 32 + 16] > 0)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/mask.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement raster และ skinMask ใน `lib/mask.ts`**

วงรูจมูกรัศมี `0.35 × ระยะระหว่างจุด 98 กับ 327` ตามสเปก ถ้าจุดทับกันที่ (0, 0) เพราะเทสต์ไม่ได้ย้าย ให้ถือว่ารัศมี 0 และไม่ลบอะไรเพิ่ม

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/mask.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/mask.ts lib/mask.test.ts package.json
git commit -m "feat: keep eyes, lips, brows, and nostrils out of the skin mask"
```

### Task 6: สนามดึงหน้า

**Files:**
- Create: `lib/warp.ts`
- Test: `lib/warp.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `FaceAdjust`, `SHAPE_CAP`, `Point`, ดัชนีจาก topology
- Produces:
  - `type FaceGeom = { points: Point[]; person: Uint8Array | null }`
  - `displacementAt(x: number, y: number, points: Point[], shape: FaceAdjust["shape"]): { dx: number; dy: number }`
  - `warpField(width: number, height: number, faces: { points: Point[]; shape: FaceAdjust["shape"]; person: Uint8Array | null }[], stride: number): { cols: number; rows: number; data: Float32Array }`

`data` ยาว `cols * rows * 2` เรียง `dx, dy` `cols = ceil(width / stride)` `rows = ceil(height / stride)` จุดกริด `(c, r)` วัดที่พิกเซล `(c * stride, r * stride)`

สูตรตาและน้ำหนัก `w = (1 - d / R)²` ใช้ตามสเปก สนามของหลายหน้าบวกกันหลังคูณน้ำหนักมาสก์ของหน้านั้น ถ้า `person` เป็น `null` ใช้น้ำหนักวงรีเฟเธอร์ที่งาน 5 สร้างผ่าน `feather` ด้วยซิกมา `0.08 × ระยะระหว่างตา` อย่างน้อย 1 พิกเซล น้ำหนัก 0 คูณแล้วได้ 0

- [ ] **Step 1: Write the failing test**

```ts
test("eye +50 at (10,0) samples backward by about a quarter pixel when the eye is 10 px wide", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[468] = { x: 0, y: 0 }
  points[33] = { x: -5, y: 0 }
  points[133] = { x: 5, y: 0 }
  const shape = identityFaceAdjust().shape
  shape.eye = 50
  const pull = displacementAt(10, 0, points, shape)
  assert.ok(Math.abs(pull.dx - -0.24687958) < 1e-4)
  assert.equal(pull.dy, 0)
})

test("a zero person weight kills a max eye pull", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[468] = { x: 0, y: 0 }
  points[33] = { x: -5, y: 0 }
  points[133] = { x: 5, y: 0 }
  const shape = identityFaceAdjust().shape
  shape.eye = 50
  const person = new Uint8Array(1)
  const field = warpField(1, 1, [{ points, shape, person }], 1)
  assert.equal(field.data[0], 0)
  assert.equal(field.data[1], 0)
})

test("an identity shape produces a zero field", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 8, y: 8 }))
  const field = warpField(4, 4, [{ points, shape: identityFaceAdjust().shape, person: null }], 2)
  assert.ok(field.data.every((value) => value === 0))
})
```

เพิ่มเทสต์กราม: เส้นกึ่งกลาง `x = 100`, จุด 172 ที่ `(80, 120)`, ระยะระหว่างตา 40, สไลเดอร์กราม +50, `displacementAt` ที่จุด 172 ได้ `dx` ห่างจาก `3.2` ไม่เกิน `1e-4` และ `dy` เป็น 0

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/warp.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `displacementAt` และ `warpField` ใน `lib/warp.ts`**

จุดสมมาตรซ้ายขวาของกราม แก้ม และจมูก คนละศูนย์ คนละรัศมีตามสเปก ปากใช้ทุกจุดใน `OUTER_LIP`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/warp.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/warp.ts lib/warp.test.ts package.json
git commit -m "feat: pull the face without moving a masked-out pixel"
```

### Task 7: น้ำหนักผิว

**Files:**
- Create: `lib/skin.ts`
- Test: `lib/skin.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `SKIN_MID_KEEP_AT_100`
- Produces:
  - `type Rgb = { r: number; g: number; b: number }`
  - `applyBands(src: Rgb, low: Rgb, mid: Rgb, high: Rgb, smooth: number, texture: number, mask: number): Rgb`
  - `evenChroma(pixel: Rgb, low: Rgb, even: number, mask: number): Rgb`

`mask` เป็น 0 ถึง 255 ฟังก์ชันใช้สูตรในสเปกเมื่อ mask เป็น 255 และคืน `src` เมื่อ mask เป็น 0 ระหว่างนั้นผสมเชิงเส้น

- [ ] **Step 1: Write the failing test**

```ts
test("smooth 0 and texture 100 keep the source inside the skin mask", () => {
  const src = { r: 0.2, g: 0.4, b: 0.6 }
  const low = { r: 0.1, g: 0.1, b: 0.1 }
  const mid = { r: 0.05, g: 0.1, b: 0.2 }
  const high = { r: 0.05, g: 0.2, b: 0.3 }
  assert.deepEqual(applyBands(src, low, mid, high, 0, 100, 255), src)
})

test("smooth 100 keeps 15 percent of the mid band", () => {
  const src = { r: 1, g: 0, b: 0 }
  const low = { r: 0, g: 0, b: 0 }
  const mid = { r: 1, g: 0, b: 0 }
  const high = { r: 0, g: 0, b: 0 }
  const out = applyBands(src, low, mid, high, 100, 100, 255)
  assert.ok(Math.abs(out.r - 0.15) < 1e-6)
})
```

เพิ่มเทสต์ว่า texture 0 ทำให้แถบสูงในมาสก์เป็น 0 และนอกมาสก์แถบสูงยังอยู่ และ even 100 เปลี่ยนโครมาแต่ลูมาของพิกเซลเดิมคงอยู่

ลูมาที่ใช้คือ `0.2126 r + 0.7152 g + 0.0722 b`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/skin.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/skin.ts`**

even ดึง `r-luma` และ `b-luma` เข้าหาค่าเดียวกันของ `low` ตาม `even / 100` แล้วบวกลูมาเดิมกลับ

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/skin.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/skin.ts lib/skin.test.ts package.json
git commit -m "feat: smooth skin without erasing texture at identity"
```

### Task 8: เมคอัพ ฟัน และตาใส

**Files:**
- Create: `lib/makeup.ts`
- Test: `lib/makeup.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Rgb`, `FaceAdjust["makeup"]`
- Produces: `applyMakeupPixel(src: Rgb, makeup: FaceAdjust["makeup"], masks: { lip: number; blush: number; shadow: number; teeth: number; eye: number; brow: number; liner: number }, high: Rgb): Rgb`

ทุกช่องใน `masks` เป็น 0 ถึง 255 อาร์กิวเมนต์ `high` คือแถบสูงของพิกเซล สำหรับคิ้ว คูณ `high` ด้วย `1 + 0.4 * makeup.brow / 100` แล้วผสมกลับตาม `masks.brow / 255`

ลิปใช้ `out = src * (1 - a) + target * a` โดย target คือ 70% สี hex และ 30% สีเดิม `a = amount / 100 * mask / 255` ฟันที่ 100 ยกเฉพาะลูมาไม่เกิน 12% และเฉพาะในมาสก์ อายไลเนอร์ที่ 100 ทา `#1A1A1A` ด้วยอัลฟา `0.7 * mask / 255`

- [ ] **Step 1: Write the failing test**

```ts
test("teeth whitening does nothing outside the inner lip", () => {
  const src = { r: 0.2, g: 0.1, b: 0.1 }
  const makeup = identityFaceAdjust().makeup
  makeup.teeth = 100
  const masks = { lip: 0, blush: 0, shadow: 0, teeth: 0, eye: 0, brow: 0, liner: 0 }
  assert.deepEqual(applyMakeupPixel(src, makeup, masks, src), src)
})

test("full lipstick is 70 percent of the lip hex mixed toward the source", () => {
  const src = { r: 1, g: 1, b: 1 }
  const makeup = identityFaceAdjust().makeup
  makeup.lip.amount = 100
  makeup.lip.hex = "#000000"
  const masks = { lip: 255, blush: 0, shadow: 0, teeth: 0, eye: 0, brow: 0, liner: 0 }
  const out = applyMakeupPixel(src, makeup, masks, src)
  assert.ok(Math.abs(out.r - 0.3) < 1e-6)
})
```

อาร์กิวเมนต์ตัวที่สี่คือแถบสูง `Rgb` สำหรับคิ้ว เพิ่มเทสต์ว่า brow 100 ที่มาสก์ 255 คูณแถบสูงด้วย 1.4 และพิกเซลนอกมาสก์ฟันไม่ขยับแม้ teeth เป็น 100

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/makeup.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `applyMakeupPixel` ใน `lib/makeup.ts`**

ลำดับผสมคือลิป บลัช อายแชโดว์ ฟัน ตาใส อายไลเนอร์ แล้วคิ้ว ตาใสเพิ่มระยะจากลูมาของพิกเซลด้วยตัวคูณ `1 + 0.15 * eyeBright / 100` เฉพาะในมาสก์ตา ไม่ขยับตำแหน่ง

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/makeup.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/makeup.ts lib/makeup.test.ts package.json
git commit -m "feat: paint makeup only inside its mask"
```

### Task 9: แสงและสี

**Files:**
- Create: `lib/grade.ts`
- Test: `lib/grade.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Rgb`, `Recipe["light"]`
- Produces: `gradePixel(pixel: Rgb, light: Recipe["light"]): Rgb`

- [ ] **Step 1: Write the failing test**

```ts
test("zero grade returns the pixel", () => {
  const pixel = { r: 0.2, g: 0.4, b: 0.6 }
  assert.deepEqual(gradePixel(pixel, { exposure: 0, contrast: 0, warmth: 0, saturation: 0 }), pixel)
})

test("exposure 50 multiplies linear color by 2^0.5", () => {
  const out = gradePixel({ r: 0.25, g: 0.25, b: 0.25 }, { exposure: 50, contrast: 0, warmth: 0, saturation: 0 })
  assert.ok(Math.abs(out.r - 0.25 * Math.sqrt(2)) < 1e-6)
})
```

เพิ่มเทสต์ warmth 50 บนพิกเซล `{ r: 0.5, g: 0.5, b: 0.5 }` ได้แดง `0.53` และน้ำเงิน `0.47`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/grade.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `gradePixel` ใน `lib/grade.ts`**

ลำดับคือ exposure, contrast, warmth, saturation แล้วตัดแต่ละช่องให้อยู่ 0 ถึง 1 ตามสเปก

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/grade.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/grade.ts lib/grade.test.ts package.json
git commit -m "feat: grade light without shifting an untouched photo"
```

### Task 10: หมุน พลิก ครอป

**Files:**
- Create: `lib/frame.ts`
- Test: `lib/frame.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Recipe["frame"]`
- Produces: `framedSize(width: number, height: number, frame: Recipe["frame"]): { width: number; height: number }` และ `sourcePixel(x: number, y: number, width: number, height: number, frame: Recipe["frame"]): { x: number; y: number } | null`

`sourcePixel` คืน `null` เมื่อจุดนั้นอยู่นอกครอป จุดที่คืนคือพิกัดในภาพก่อนเฟรม

- [ ] **Step 1: Write the failing test**

```ts
test("one turn swaps the axes", () => {
  assert.deepEqual(framedSize(2, 5, { turns: 1, flipX: false, crop: null }), { width: 5, height: 2 })
})

test("a zero-size crop is ignored", () => {
  const frame = { turns: 0, flipX: false, crop: { x: 0, y: 0, w: 0, h: 1 } }
  assert.deepEqual(framedSize(4, 4, frame), { width: 4, height: 4 })
  assert.deepEqual(sourcePixel(1, 1, 4, 4, frame), { x: 1, y: 1 })
})
```

เพิ่มเทสต์พลิกซ้ายขวา: พิกเซล `x = 0` ของภาพกว้าง 4 อ่านจาก `x = 3`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/frame.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/frame.ts`**

หมุนก่อน แล้วพลิก แล้วครอป ครอปเป็นสัดส่วนของภาพหลังหมุนและพลิก

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/frame.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/frame.ts lib/frame.test.ts package.json
git commit -m "feat: rotate, flip, and crop before any retouch"
```

### Task 11: เรนเดอร์อ้างอิงทั้งใบ

**Files:**
- Create: `lib/composite.ts`
- Test: `lib/composite.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: ฟังก์ชันจาก tasks 5 ถึง 10
- Produces:
  - `type Image = { width: number; height: number; rgba: Uint8ClampedArray }`
  - `renderCpu(source: Image, faces: { points: Point[]; adjust: FaceAdjust; score: number; person: Uint8Array | null }[], recipe: Recipe): Image`

หน้าที่มี `score < 0.5` ไม่ถูกแต่งผิวและโครงหน้า แต่เมคอัพก็ไม่ถูกทาบนหน้านั้น แสง สี ข้อความ และเฟรมยังทำงาน `recipe.faces[i]` จับคู่กับ `faces[i]` ถ้ายาวน้อยกว่า ให้หน้าที่เกินใช้ `identityFaceAdjust()` ช่วงกริดของการส่งออกคือ 1 แต่ `renderCpu` คำนวณทีละพิกเซลผ่าน `displacementAt` ไม่ได้ลดรูป

แถบความถี่ของภาพเล็กในเทสต์สร้างโดยให้ low คือค่าพิกเซลเอง mid และ high เป็น 0 เมื่อไม่ได้ส่งอย่างอื่น ฟังก์ชันนี้รับภาพเดียว แล้วสร้าง low ด้วยค่าเฉลี่ยกล่อง 3×3, mid และ high ให้ครบ `src = low + mid + high` โดย high คือส่วนที่เหลือหลังหัก low และ mid ที่นิยามในไฟล์เดียวกัน เทสต์เอกลักษณ์ไม่ต้องรู้วิธีแยก ขอแค่ผลเท่าต้นฉบับ

- [ ] **Step 1: Write the failing test**

```ts
test("an identity recipe returns every source pixel", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 1, 2, 3, 255])
  const source = { width: 2, height: 2, rgba }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 1, person: null }], recipe)
  assert.deepEqual(out.rgba, rgba)
})

test("a rejected face score does not move pixels when only the jaw slider is set", () => {
  const rgba = new Uint8ClampedArray(16)
  rgba[3] = 255
  rgba.fill(255)
  const source = { width: 2, height: 2, rgba }
  const recipe = fillFacesIfEmpty(emptyRecipe(), 1)
  recipe.faces[0].shape.jaw = 50
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  const out = renderCpu(source, [{ points, adjust: recipe.faces[0], score: 0.4, person: null }], recipe)
  assert.deepEqual(out.rgba, rgba)
})
```

เพิ่มเทสต์สองหน้า: ภาพ 2×1 สองพิกเซลคนละหน้า สูตรหน้า 0 ตั้ง exposure ไม่ได้ เพราะ exposure เป็นระดับภาพ ให้หน้า 0 ตั้ง lip amount 100 และหน้า 1 เป็นเอกลักษณ์ แล้วพิกเซลของหน้า 1 เท่าต้นฉบับ วางจุดปากของหน้า 0 ให้ครอบพิกเซลซ้ายเท่านั้น

เพิ่มเทสต์ไม่มีหน้า: `faces` ว่าง และ `light.exposure` เป็น 50 แล้วพิกเซลขาว `255` เปลี่ยนค่า เทสต์นี้ปักกรณีเปิดรูปแล้วไม่เจอหน้า แต่แสงยังทำงาน

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/composite.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `renderCpu` ใน `lib/composite.ts`**

ลำดับต่อพิกเซลคือ เฟรม, ดึง, ผิว, เมคอัพ, แสง ข้อความและสติกเกอร์ยังไม่วาดในงานนี้

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/composite.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/composite.ts lib/composite.test.ts package.json
git commit -m "feat: render an untouched photo back unchanged"
```

### Task 12: ข้อความ สติกเกอร์ และฉากหลัง

**Files:**
- Create: `lib/overlay.ts`
- Test: `lib/overlay.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Recipe`, `Point`, `STUDIO_LIMITS`, ดัชนีหมุดจาก topology
- Produces:
  - `textBox(width: number, height: number, text: Recipe["texts"][number]): { cx: number; cy: number; fontPx: number }`
  - `stickerPose(points: Point[], sticker: Recipe["stickers"][number]): { x: number; y: number; size: number; rotation: number }`
  - `compositeBackground(sharp: Rgb, blurred: Rgb, person: number, blurAmount: number): Rgb`

`person` เป็น 0 ถึง 255 เมื่อ `blurAmount` เป็น 0 คืน `sharp` เสมอ ขนาดสติกเกอร์ที่สเกล 100 คือ `0.4 × ระยะระหว่างตา` ที่สเกล 0 คือ `0.12 × ระยะระหว่างตา` มุมหมุนคือมุมจากจุด 33 ไป 263 ข้อความขนาด 0 คือ `0.02 × ด้านสั้น` ขนาด 50 คือ `0.08 × ด้านสั้น` ตำแหน่ง 0,0 คือกึ่งกลางภาพ

- [ ] **Step 1: Write the failing test**

```ts
test("blur amount 0 keeps the sharp pixel even outside the person", () => {
  const sharp = { r: 0.2, g: 0.2, b: 0.2 }
  const blurred = { r: 1, g: 0, b: 0 }
  assert.deepEqual(compositeBackground(sharp, blurred, 0, 0), sharp)
})

test("a nose sticker at scale 100 is 40 percent of the interocular distance", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  points[1] = { x: 10, y: 10 }
  points[33] = { x: 0, y: 0 }
  points[263] = { x: 40, y: 0 }
  const pose = stickerPose(points, { id: "s", anchor: "nose", dx: 0, dy: 0, scale: 100, face: 0 })
  assert.equal(pose.size, 16)
  assert.equal(pose.x, 10)
  assert.equal(pose.y, 10)
})
```

เพิ่มเทสต์ว่าสติกเกอร์เกิน `STUDIO_LIMITS.maxStickers` ถูกตัดโดย `clipStickers(stickers)` ที่ผลิตในไฟล์นี้ และข้อความเกิน 8 ชั้นถูกตัดเช่นกัน

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/overlay.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/overlay.ts`**

`compositeBackground` ใช้ `out = person/255 * sharp + (1 - person/255) * blurred` เมื่อ blurAmount มากกว่า 0 ตัวเบลอของภาพทั้งใบทำตอนเรียก `renderCpu` ในงานถัดไปของหน้าจอ ไม่ทำในเทสต์นี้

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/overlay.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/overlay.ts lib/overlay.test.ts package.json
git commit -m "feat: place stickers and keep an unblurred subject"
```

### Task 13: นโยบายโมเดล กล้อง และการตามจุด

**Files:**
- Create: `lib/runtime.ts`
- Test: `lib/runtime.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `STUDIO_LIMITS`
- Produces:
  - `modelDecision(actualBytes: number, expectedBytes: number, retried: boolean): "ok" | "retry" | "fail"`
  - `nextDetectInterval(samples: { t: number; fps: number }[], now: number): 1 | 2`
  - `type Euro = { minCutoff: number; beta: number; value: number | null }`
  - `stepEuro(state: Euro, sample: number, dt: number): Euro`
  - `faceFade(missingMs: number): number`

`modelDecision` คืน `ok` เมื่อขนาดตรง `retry` เมื่อไม่ตรงและยังไม่เคย retry `fail` เมื่อไม่ตรงและเคย retry แล้ว `nextDetectInterval` คืน 2 เมื่อตัวอย่างในช่วง 500 มิลลิวินาทีล่าสุดมีอย่างน้อยหนึ่งค่าและทุกค่าต่ำกว่า 24 นอกนั้นคืน 1 `faceFade` คืน 1 ที่ 0 มิลลิวินาที และ 0 ตั้งแต่วินาที 150 เป็นต้นไป ระหว่างนั้นเป็นเส้นตรง `stepEuro` ใช้ minCutoff 1.2 และ beta 0.04 ตามสเปก เมื่อ `value` ยังเป็น `null` ให้รับ sample นั้นเป็นค่าแรก

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/runtime.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/runtime.ts`**

ตัวกรอง one-euro ใช้สูตรมาตรฐานของ Casiez, Roussel และ Vogel ปี 2012 ด้วยค่าคงที่ในสเปก ไม่ต้องทดสอบสัมประสิทธิ์กลางทาง ทดสอบแค่ว่าตัวอย่างแรกถูกจำ และตัวอย่างเดิมซ้ำได้ค่าเดิม

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/runtime.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/runtime.ts lib/runtime.test.ts package.json
git commit -m "feat: define model, fps, and face-fade policy"
```

### Task 14: จัดทิศภาพและคำตัดสินของไฟล์

**Files:**
- Create: `lib/ingest.ts`
- Test: `lib/ingest.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `STUDIO_LIMITS`
- Produces:
  - `acceptMime(mime: string): { ok: true } | { ok: false; message: string }`
  - `orientationSwapsAxes(orientation: number): boolean`
  - `fitLongEdge(width: number, height: number, maxEdge: number): { width: number; height: number; notice: string | null }`

`acceptMime` รับ `image/jpeg`, `image/png`, `image/webp` นอกนั้นคืน `{ ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" }` รวม `image/heic` `orientationSwapsAxes` เป็นจริงเฉพาะ 5, 6, 7, 8 `fitLongEdge` ย่อให้ด้านยาวไม่เกิน `maxEdge` โดยรักษาสัดส่วนเป็นจำนวนเต็มปัดลงอย่างน้อย 1 และเมื่อย่อจริงให้ `notice` เป็น `ย่อเพื่อแต่งเหลือด้านยาว 4096` เฉพาะเมื่อ `maxEdge` คือ 4096 ถ้าไม่ย่อ `notice` เป็น `null`

- [ ] **Step 1: Write the failing test**

```ts
test("heic is refused and jpeg is accepted", () => {
  assert.deepEqual(acceptMime("image/heic"), { ok: false, message: "บันทึกเป็น JPEG หรือ PNG ก่อน" })
  assert.deepEqual(acceptMime("image/jpeg"), { ok: true })
})

test("orientations 5 through 8 swap axes", () => {
  assert.equal(orientationSwapsAxes(6), true)
  assert.equal(orientationSwapsAxes(1), false)
})

test("a 5000 pixel edge is fitted to 4096 and announced", () => {
  const fit = fitLongEdge(5000, 2500, 4096)
  assert.equal(fit.width, 4096)
  assert.equal(fit.notice, "ย่อเพื่อแต่งเหลือด้านยาว 4096")
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/ingest.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/ingest.ts`**

การเรียก `createImageBitmap` ด้วย `imageOrientation: "from-image"` อยู่ในงานหน้าจอ งานนี้ล็อกเฉพาะคำตัดสินที่เทสต์ได้ใน Node

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/ingest.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/ingest.ts lib/ingest.test.ts package.json
git commit -m "feat: accept only upright jpeg, png, and webp"
```

### Task 15: สถานะที่หน้าจอต้องแสดง

**Files:**
- Create: `lib/view.ts`
- Test: `lib/view.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `Recipe`, `STUDIO_LIMITS`
- Produces: `studioView(input: { hasPhoto: boolean; faceCount: number; camera: boolean; model: "idle" | "loading" | "ready" | "failed"; cameraError: boolean }): { headline: string | null; facePick: boolean; panels: { skin: boolean; shape: boolean; makeup: boolean }; cameraLine: string | null }`

เมื่อไม่มีรูป `headline` คือ `รูปและวิดีโออยู่บนเครื่องนี้` และ `facePick` เป็นเท็จ เมื่อมีรูปแต่ไม่มีหน้า `headline` คือ `ไม่เจอหน้า แสง สี ครอป และข้อความยังใช้ได้` และแผงผิว โครง เมคอัพถูกปิด เมื่อกล้องเปิด `facePick` เป็นเท็จ และ `cameraLine` คือ `กล้องสดแต่งทุกหน้าที่เห็นพร้อมกัน` เมื่อ `model` เป็น `loading` ให้ `headline` เป็น `กำลังเตรียมตัวจับหน้า` เมื่อ `cameraError` ให้ `cameraLine` เป็น `ใช้กล้องไม่ได้ เปิดรูปจากเครื่องแทนได้` เมื่อ `model` เป็น `failed` ให้ `headline` เป็น `โหลดตัวจับหน้าไม่สำเร็จ`

- [ ] **Step 1: Write the failing test**

```ts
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
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/view.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `studioView` ใน `lib/view.ts`**

ลำดับความสำคัญของ `headline` คือ model failed, model loading, ไม่มีรูป, ไม่เจอหน้า, นอกนั้น `null`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/view.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/view.ts lib/view.test.ts package.json
git commit -m "feat: state the studio empty, loading, and no-face lines"
```

### Task 16: ขนาดส่งออกและความละเอียดพรีวิว

**Files:**
- Create: `lib/export.ts`
- Test: `lib/export.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `STUDIO_LIMITS`, `framedSize`, `Recipe["frame"]`
- Produces: `PREVIEW_STRIDE = 2`, `EXPORT_STRIDE = 1`, `exportPixelSize(sourceWidth: number, sourceHeight: number, frame: Recipe["frame"]): { width: number; height: number }`, `previewPixelSize(exportWidth: number, exportHeight: number): { width: number; height: number }`

`exportPixelSize` เท่ากับ `framedSize` ของต้นฉบับ ไม่ใช่ขนาดพรีวิว `previewPixelSize` ย่อให้ด้านยาวไม่เกิน `STUDIO_LIMITS.previewLongEdge` ถ้าเล็กกว่าอยู่แล้วคืนขนาดเดิม `JPEG_QUALITY` ส่งออกเป็น `STUDIO_LIMITS.jpegQuality`

- [ ] **Step 1: Write the failing test**

```ts
test("export keeps a 4000 pixel framed edge instead of the preview edge", () => {
  const size = exportPixelSize(4000, 3000, { turns: 0, flipX: false, crop: null })
  assert.deepEqual(size, { width: 4000, height: 3000 })
  const preview = previewPixelSize(size.width, size.height)
  assert.equal(Math.max(preview.width, preview.height), 1280)
})

test("strides stay 2 for preview and 1 for export", () => {
  assert.equal(PREVIEW_STRIDE, 2)
  assert.equal(EXPORT_STRIDE, 1)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/export.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `lib/export.ts`**

ฟังก์ชันเข้ารหัสจริง `encodePng(canvas)` และ `encodeJpeg(canvas)` อยู่ไฟล์เดียวกัน แต่เรียกได้เฉพาะในเบราว์เซอร์ เทสต์ Node ไม่เรียกมัน มันต้องใช้ `JPEG_QUALITY` ตอนถูกเรียก

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/export.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/export.ts lib/export.test.ts package.json
git commit -m "feat: export the framed original instead of the preview"
```

### Task 17: ที่เก็บต้นฉบับและการจับหน้าปลอม

**Files:**
- Create: `lib/store.ts`
- Create: `lib/detect.ts`
- Test: `lib/store.test.ts`
- Test: `lib/detect.test.ts`
- Modify: `package.json`
- Modify: `THIRD_PARTY_NOTICES.md`

**Interfaces:**
- Consumes: `Recipe`, `Point`, `modelDecision`
- Produces:
  - `type OriginalStore = { put(id: string, blob: Blob): Promise<void>; get(id: string): Promise<Blob | null> }`
  - `memoryStore(): OriginalStore`
  - `type RawFace = { score: number; points: Point[] }`
  - `adjustableFaces(raw: RawFace[]): RawFace[]`

`memoryStore` เก็บใน `Map` และ `put` ซ้ำที่ไอดีเดิมต้องไม่เปลี่ยนไบต์ที่ `get` คืนจากครั้งแรก ให้เก็บสำเนา `detect.ts` ส่งออก `adjustableFaces` ซึ่งตัดหน้าคะแนนต่ำกว่า 0.5 ออกจากชุดที่จะแต่ง แต่ฟังก์ชัน `listedFaces(raw)` คืนทุกรายการที่คะแนนมากกว่า 0 เพื่อให้จอเห็นว่าจับได้ สูงสุด `STUDIO_LIMITS.maxFaces` ตัวแรก

การสร้าง FaceLandmarker ของจริงอยู่ใน `createDetector()` ในไฟล์เดียวกัน และถูกเรียกจากหน้าจอเท่านั้น เทสต์ไม่เรียกมัน ตอนติดตั้ง `@mediapipe/tasks-vision` ให้ล็อกเวอร์ชันใน `package.json` และบันทึกจำนวนไบต์ของไฟล์โมเดลสองไฟล์ลง `lib/models.ts` เป็น `FACE_LANDMARKER_BYTES` กับ `SELFIE_SEGMENTER_BYTES` หลังดาวน์โหลดไฟล์จริงหนึ่งครั้ง เทสต์ตรวจว่าสองค่านี้เป็นจำนวนเต็มบวก

- [ ] **Step 1: Write the failing test**

```ts
test("putting the same id twice does not replace the original bytes", async () => {
  const store = memoryStore()
  await store.put("a", new Blob(["one"]))
  await store.put("a", new Blob(["two"]))
  const blob = await store.get("a")
  assert.equal(await blob?.text(), "one")
})

test("a low score face is listed but not adjustable", () => {
  const raw = [
    { score: 0.9, points: [] },
    { score: 0.4, points: [] },
  ]
  assert.equal(listedFaces(raw).length, 2)
  assert.equal(adjustableFaces(raw).length, 1)
  assert.equal(adjustableFaces(raw)[0].score, 0.9)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/store.test.ts lib/detect.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement the store, the face lists, and the model byte constants**

เพิ่มเครดิต Apache-2.0 ของ MediaPipe ใน `THIRD_PARTY_NOTICES.md` ในคอมมิตนี้ `createDetector` ใช้ `numFaces: 4` และเปิดม่านตา

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/store.test.ts lib/detect.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/store.ts lib/store.test.ts lib/detect.ts lib/detect.test.ts lib/models.ts package.json package-lock.json THIRD_PARTY_NOTICES.md
git commit -m "feat: keep original bytes and list weak faces without editing them"
```

### Task 18: หน้าห้องแต่งรูป

**Files:**
- Create: `app/page.tsx`
- Create: `components-shell.tsx`
- Create: `components/stage.tsx`
- Create: `components/panels.tsx`
- Create: `lib/gl.ts`
- Modify: `lib/store.ts` เพิ่ม `idbStore`
- Modify: `package.json` ถ้ายังขาดดีเพนเดนซีจากงาน 17

**Interfaces:**
- Consumes: `studioView`, `renderCpu`, `warpField`, `PREVIEW_STRIDE`, `EXPORT_STRIDE`, `applyLook`, `commit`, `acceptMime`, `fitLongEdge`, `createDetector`, `memoryStore` ไม่ถูกใช้ในหน้าจริง ให้ใช้ `idbStore(): OriginalStore` ที่เพิ่มใน `lib/store.ts` โดยทำตามอินเทอร์เฟซเดียวกับ `memoryStore` และไม่เขียนทับไอดีเดิม
- Produces: หน้า `/` ที่กดได้ ไม่มีลิงก์ออกไปแอปอื่น

`gl.ts` มี `drawPreview(gl: WebGL2RenderingContext, source: TexImageSource, field: { cols: number; rows: number; data: Float32Array }, width: number, height: number): void` เชดเดอร์ชิ้นส่วนสุ่ม `field` แบบไบลิเนียร์แล้วสุ่มสีจากภาพต้นฉบับที่พิกัดถอยหลัง ห้ามมีสูตร `SHAPE_CAP` ในไฟล์นี้

- [ ] **Step 1: Write the failing test**

เทสต์ของงานนี้อยู่แล้วใน `lib/view.test.ts` และ `lib/export.test.ts` เพิ่มเทสต์เดียวใน `lib/gl.test.ts` ว่าซอร์สของเชดเดอร์ที่ส่งออกชื่อ `PREVIEW_FRAGMENT` ไม่มีสตริง `0.18` และไม่มีสตริง `SHAPE_CAP`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/gl.test.ts`
Expected: FAIL เพราะยังไม่มี `PREVIEW_FRAGMENT`

- [ ] **Step 3: Implement the page, the shell, and the preview shader**

ใช้สกิล `frontend-design` ภาษาไทยทั้งหน้า ตามโครงในสเปก ปุ่มคือ เปิดรูป, เปิดกล้อง, เลิกทำ, ทำซ้ำ, ส่งออก ส่งออกมีสองทางคือ PNG และ JPEG แท็บคือ ลุค, ผิว, รูปหน้า, เมคอัพ, แสงและฉาก ลุคคือ ปิด, ธรรมชาติ, สตูดิโอ, ชัด กดค้างที่ภาพหรือกดสเปซบาร์เพื่อเห็นต้นฉบับ แตะใบหน้าเพื่อเลือกหน้าเดียว และแตะพื้นที่ว่างเพื่อกลับไปทุกหน้า แผงขวากว้าง 320 พิกเซลบนจอกว้าง และอยู่ด้านล่างบนจอแคบ ไม่มีลิงก์ออกไปแอปอื่น ระหว่างลากสไลเดอร์ใช้พรีวิวจาก `warpField` ที่ `PREVIEW_STRIDE` ไม่เรียก `renderCpu` จนกว่าจะปล่อยสไลเดอร์หรือกดส่งออก การปล่อยสไลเดอร์เรียก `commit` เปิดรูปเรียก `createImageBitmap` ด้วย `imageOrientation: "from-image"` แล้วค่อยจับหน้า พรีเซ็ตอ่านและเขียน `localStorage` คีย์ `studio-presets-v1` สติกเกอร์สามแบบวาดในโค้ดคือหัวใจ ดาว และกรอบแว่น ต้นฉบับภาพอยู่ที่ `idbStore`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS ทั้งชุด

จากนั้นเปิด `npm run dev` แล้วตรวจในเบราว์เซอร์: เปิด `/` โดยไม่มีรูป, เปิดรูปที่ไม่มีหน้า, เปิดรูปที่มีหน้าแล้วกด «ปิด» เทียบกับต้นฉบับด้วยการกดค้าง, เลื่อนตาไป +50 แล้วตรวจว่าฉากหลังไม่บิด, ส่งออกแล้วขนาดภาพตรงกับไฟล์หลังเฟรม

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx components lib/gl.ts lib/gl.test.ts lib/store.ts
git commit -m "feat: open the studio on its own page"
```

### Task 19: กล้องสด

**Files:**
- Modify: `components-shell.tsx`
- Modify: `components/stage.tsx`
- Create: `lib/live.ts`
- Test: `lib/live.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `nextDetectInterval`, `stepEuro`, `faceFade`, `studioView`, `drawPreview`, `warpField`, `PREVIEW_STRIDE`
- Produces: `fadePoints(points: Point[] | null, missingMs: number): Point[] | null` ซึ่งคืน `null` เมื่อ `faceFade` เป็น 0

กล้องใช้ `FaceAdjust` ก้อนเดียวจาก `recipe.faces[0]` ถ้ายังไม่มีก้อนให้ใช้ `identityFaceAdjust()` แล้วเขียนกลับลงทุกหน้าที่เห็นในเฟรมนั้นโดยไม่เก็บดัชนีข้ามเฟรม ถ่ายภาพนิ่งเรียก `renderCpu` ที่ความละเอียดวิดีโอที่ได้จริง บันทึกด้วย `MediaRecorder` เป็น WebM แล้วดาวน์โหลด ไม่มีคำขออัปโหลด

- [ ] **Step 1: Write the failing test**

```ts
test("a face missing for 150 ms no longer returns points", () => {
  const points = Array.from({ length: 478 }, () => ({ x: 1, y: 1 }))
  assert.equal(fadePoints(points, 150), null)
  assert.equal(fadePoints(points, 0)?.length, 478)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/live.test.ts`
Expected: FAIL เพราะยังไม่มีโมดูล

- [ ] **Step 3: Implement `fadePoints` และต่อกล้องในเชลล์**

เมื่อผู้ใช้ไม่ให้สิทธิ์กล้อง แสดงประโยคจาก `studioView` และปุ่มเปิดรูปยังกดได้ ความละเอียดที่ขอคือ `STUDIO_LIMITS.liveWidth` คูณ `liveHeight`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS

ตรวจในเบราว์เซอร์: เปิดกล้อง, บังหน้าจนหลุดเฟรมแล้วเอฟเฟกต์ต้องหายภายในเวลาอันสั้น, กดถ่ายภาพแล้วยังอยู่บนเครื่อง

- [ ] **Step 5: Commit**

```bash
git add lib/live.ts lib/live.test.ts components package.json
git commit -m "feat: retouch the live camera without keeping a stale face"
```

### Task 20: ตรวจทั้งระบบก่อนเรียกว่าเสร็จ

**Files:**
- Modify: ไม่มีไฟล์ใหม่ ถ้าเจอช่องโหว่ให้แก้ไฟล์เจ้าของพฤติกรรมนั้น แล้วเพิ่มเทสต์ในไฟล์เทสต์ของมัน

**Interfaces:**
- Consumes: ทุกอินเทอร์เฟซข้างต้น
- Produces: ไม่มีอินเทอร์เฟซใหม่

- [ ] **Step 1: Write the failing test**

ถ้าตอนตรวจเจอพฤติกรรมที่สเปกห้ามแต่เทสต์ยังไม่ปัก ให้เขียนเทสต์นั้นก่อนลงมือแก้ อย่างน้อยรันชุดนี้ซ้ำแล้วต้องยังผ่าน:

```bash
npm test
```

- [ ] **Step 2: Run the studio in the browser**

ใช้สกิล `verification-before-completion` และ `web-design-guidelines` ตรวจครบรายการนี้:

- `/` ไม่มีรูป แสดงประโยคว่ารูปอยู่บนเครื่อง และมีปุ่มเปิดรูปกับเปิดกล้อง
- ไฟล์ HEIC หรือชนิดอื่นถูกปฏิเสธด้วยประโยคในสเปก
- รูปไม่มีหน้า แล้วยังเลื่อนแสงและครอปได้ แผงผิวถูกปิด
- รูปมีหน้า กด «ชัด» แล้วกดค้างเห็นต้นฉบับ ปล่อยแล้วกลับ
- สไลเดอร์ตาสุดทาง ขอบภาพไม่บิด
- สองหน้า แตะหน้าหนึ่งแล้วเลื่อนกราม อีกหน้าไม่เปลี่ยน
- ส่งออก PNG แล้วความกว้างเท่าภาพหลังเฟรม
- กล้องถูกปฏิเสธแล้วยังเปิดรูปได้
- ไม่มีคำขอเครือข่ายที่แนบไบต์ของรูป ระหว่างแต่งหลังจากโมเดลโหลดเสร็จ

- [ ] **Step 3: Fix only the failures those checks name**

ใช้สกิล `debugging-and-error-recovery` ถ้าเทสต์หรือหน้าจอล้ม ห้ามขยายขอบเขตไปใส่ BiSeNet หรือกล้องเสมือนในงานนี้

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -u
git commit -m "fix: close the studio gaps found in the full pass"
```

คอมมิตนี้ทำเมื่อมีการแก้เท่านั้น ถ้าตรวจผ่านโดยไม่แก้ไฟล์ ไม่ต้องคอมมิตว่าง
