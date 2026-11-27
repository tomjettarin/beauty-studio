# ห้องแต่งรูป

แอปแต่งรูปสำหรับใช้คนเดียว รูปและวิดีโออยู่บนเครื่องที่เปิดหน้าเว็บ ไม่มีบัญชี และไม่มีส่วนที่ส่งไฟล์ออกไป

ตอนนี้หน้าแรกบอกแค่ว่าไฟล์อยู่บนเครื่อง การแต่งรูปตามแผนอยู่ใน `docs/superpowers/plans/2026-11-27-beauty-studio.md`

## รันบนเครื่อง

ต้องมี Node.js 22

```bash
npm install
npm run dev
```

เปิด `http://127.0.0.1:4327`

## ตรวจ

```bash
npm run verify
```

คำสั่งนี้รัน `typecheck`, `lint`, `test`, แล้ว `build` ตามลำดับ เทสใช้ `tsx --test`

เวิร์กโฟลว์ GitHub Actions อยู่ใน `.github/workflows/verify.yml` และรันคำสั่งเดียวกันทุกครั้งที่ push หรือเปิด pull request

# Beauty studio

A personal photo studio. Pictures and video stay on the machine that opens the page. There is no account, and the app does not upload those files.

The first screen only says that files stay on this machine. The retouch work is specified in `docs/superpowers/plans/2026-11-27-beauty-studio.md`.

## Run locally

Node.js 22 is required.

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:4327`.

## Check

```bash
npm run verify
```

That runs typecheck, lint, test, then build. Tests use `tsx --test`.

The GitHub Actions workflow at `.github/workflows/verify.yml` runs the same command on every push and pull request.
