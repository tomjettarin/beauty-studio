"use client"

import { useRef, type PointerEvent, type RefObject } from "react"

type StageProps = {
  width: number
  height: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  glRef: RefObject<HTMLCanvasElement | null>
  onHoldStart: () => void
  onHoldEnd: () => void
  onPick: (x: number, y: number) => void
  onBrush?: (x: number, y: number) => void
}

export function Stage({ width, height, canvasRef, glRef, onHoldStart, onHoldEnd, onPick, onBrush }: StageProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const hold = useRef<number | null>(null)

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = boxRef.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    return {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    }
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    hold.current = window.setTimeout(() => {
      hold.current = null
      onHoldStart()
    }, 180)
  }

  function endHold() {
    if (hold.current !== null) {
      window.clearTimeout(hold.current)
      hold.current = null
    }
    onHoldEnd()
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const pending = hold.current
    if (pending !== null) {
      window.clearTimeout(pending)
      hold.current = null
      const at = point(event)
      if (at && onBrush) onBrush(at.x, at.y)
      else if (at) onPick(at.x, at.y)
      return
    }
    onHoldEnd()
  }

  return (
    <div
      ref={boxRef}
      className="relative w-full touch-manipulation select-none overflow-hidden bg-[#d5dee6]"
      style={{ aspectRatio: `${width} / ${height}` }}
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="รูปที่แต่งแล้ว" />
      <canvas ref={glRef} className="invisible absolute inset-0 h-full w-full" aria-hidden="true" />
    </div>
  )
}
