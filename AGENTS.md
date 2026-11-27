# ห้องแต่งรูป

แอปนี้อยู่ที่ `/` ของรีโปนี้ สเปกคือ `docs/superpowers/specs/2026-11-27-beauty-studio-design.md` แผนคือ `docs/superpowers/plans/2026-11-27-beauty-studio.md` อ่านสกิล `.agents/skills/beauty-studio/SKILL.md` ก่อนแตะสูตรแต่งรูป

## กฎที่ล็อก

- ไม่ทำแบบขอไปที ไม่ทิ้ง TODO, สตับ หรือเพลสโฮลเดอร์ในโค้ดที่ส่ง
- ห้ามใช้ `any` ห้ามปิดกฎลินต์โดยไม่มีเหตุผลที่เขียนไว้ในไฟล์นั้น
- ห้ามเรียก API ปัญญาประดิษฐ์ที่ต้องจ่ายเงิน
- รูป วิดีโอ และเฟรมกล้องห้ามออกจากเครื่อง
- ดีเพนเดนซีต้องเป็นสัญญา MIT, Apache หรือ BSD และมีชื่อใน `THIRD_PARTY_NOTICES.md` ห้ามนำโค้ด GPL หรือซอร์สที่ไม่มีสัญญาเข้ามา
- ข้อความบนจอเป็นภาษาไทยตามสเปก
- คำกล่าวว่าผ่านต้องอิงคำสั่งที่รันจริงและผลของคำสั่งนั้น
- สูตรเอกลักษณ์บน `renderCpu` ต้องคืนพิกเซลเดิม `skin.texture` ที่เอกลักษณ์คือ 100 ปริมาณอื่นคือ 0
- ตา ปาก คิ้ว และรูจมูกอยู่นอกมาสก์ผิว จุดที่มาสก์คนเป็น 0 ต้องได้ระยะดึง 0
- สูตรดึงหน้ามีที่เดียวใน TypeScript เชดเดอร์รับกริดที่คำนวณแล้ว

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
