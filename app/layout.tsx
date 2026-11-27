import type { ReactNode } from "react"
import type { Metadata } from "next"
import { Kanit, Mitr, Noto_Sans_Thai, Noto_Serif_Thai, Prompt, Sarabun } from "next/font/google"
import "./globals.css"

const sans = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-app-sans",
})

const serif = Noto_Serif_Thai({
  subsets: ["thai", "latin"],
  weight: ["500", "600"],
  variable: "--font-app-serif",
})

const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "600"], variable: "--font-sarabun" })
const kanit = Kanit({ subsets: ["thai", "latin"], weight: ["400", "600"], variable: "--font-kanit" })
const prompt = Prompt({ subsets: ["thai", "latin"], weight: ["400", "600"], variable: "--font-prompt" })
const mitr = Mitr({ subsets: ["thai", "latin"], weight: ["400", "600"], variable: "--font-mitr" })

export const metadata: Metadata = {
  title: "ห้องแต่งรูป",
  description: "แต่งรูปบนเครื่องนี้ รูปและวิดีโอไม่ออกจากเครื่อง",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={`${sans.variable} ${serif.variable} ${sarabun.variable} ${kanit.variable} ${prompt.variable} ${mitr.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">{children}</body>
    </html>
  )
}
