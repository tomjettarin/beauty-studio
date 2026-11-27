---
name: beauty-studio
description: Use when editing the personal photo studio at / or lib, including skin, face shape, makeup, camera, export, or the studio plan.
---

# ห้องแต่งรูป

สเปกที่ล็อกตัวเลขและขอบเขตอยู่ที่ `docs/superpowers/specs/2026-11-27-beauty-studio-design.md` แผนลงมืออยู่ที่ `docs/superpowers/plans/2026-11-27-beauty-studio.md` อ่านสเปกก่อนแก้ ถ้าโค้ดกับสเปกไม่ตรง สเปกชนะจนกว่าผู้ใช้จะแก้สเปก

## หลัก

- ไม่ทำแบบขอไปที งานหนึ่งเสร็จเมื่อเทสต์ของงานนั้นผ่าน และภาพเอกลักษณ์ยังตรงต้นฉบับ
- สูตรเอกลักษณ์บน `renderCpu` ต้องคืนพิกเซลเดิมทุกตำแหน่ง `identityFaceAdjust().skin.texture` คือ 100 ฟิลด์ปริมาณอื่นคือ 0
- สูตรดึงหน้ามีที่เดียว คือ `warpField` / `displacementAt` เชดเดอร์รับกริดที่ฟังก์ชันนี้คำนวณ ห้ามเขียนสูตรดึงซ้ำใน GLSL
- ตา ปาก คิ้ว และรูจมูกอยู่นอกมาสก์ผิว
- จุดที่น้ำหนักมาสก์คนเป็น 0 ต้องได้ระยะดึง 0
- รูป วิดีโอ และเฟรมกล้องห้ามถูกอัปโหลด
- ห้ามนำไฟล์จากโปรเจกต์ GPL รวมถึง FaceStudio เข้ามาในรีโป ห้ามนำซอร์สจากรีโปที่ไม่มีสัญญาอนุญาต ดีเพนเดนซีต้องเป็น MIT, Apache หรือ BSD และมีชื่อใน `THIRD_PARTY_NOTICES.md`
- ห้ามเรียก API ปัญญาประดิษฐ์ที่ต้องจ่ายเงิน ห้ามส่งไบต์ของรูปหรือวิดีโอออกจากเครื่อง
- ห้ามทิ้ง TODO, สตับ หรือเพลสโฮลเดอร์ ห้ามใช้ `any` และห้ามปิดกฎลินต์โดยไม่มีเหตุผลที่เขียนไว้
- ห้องนี้อยู่ที่ `/` ของรีโปนี้ ไม่มีลิงก์ไปแอปอื่น

## ลำดับเมื่อลงมือ

ใช้ `executing-plans` ทีละงานในแผน งานละรอบใช้ `test-driven-development` ก่อนคอมมิตใช้ `verification-before-completion` หน้าจอใช้ `frontend-design` แล้วตรวจด้วย `web-design-guidelines` โค้ดที่แตะให้เล็กตาม `karpathy-guidelines`
