"use client"

import { useRef, useState, type PointerEvent, type RefObject } from "react"

type StageProps = {
  width: number
  height: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  glRef: RefObject<HTMLCanvasElement | null>
  brushRadius?: number
  onHoldStart: () => void
  onHoldEnd: () => void
  onPick: (x: number, y: number) => void
  onBrush?: (x: number, y: number) => void
  onLayerDown?: (x: number, y: number) => boolean
  onLayerMove?: (x: number, y: number) => void
  onLayerUp?: () => void
}

export function Stage({
  width,
  height,
  canvasRef,
  glRef,
  brushRadius = 0,
  onHoldStart,
  onHoldEnd,
  onPick,
  onBrush,
  onLayerDown,
  onLayerMove,
  onLayerUp,
}: StageProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const hold = useRef<number | null>(null)
  const dragging = useRef(false)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)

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
    const at = point(event)
    if (at && !onBrush && onLayerDown?.(at.x, at.y)) {
      dragging.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }
    hold.current = window.setTimeout(() => {
      hold.current = null
      onHoldStart()
    }, 180)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const at = point(event)
    if (at && brushRadius > 0) setCursor(at)
    if (!at || !dragging.current) return
    onLayerMove?.(at.x, at.y)
  }

  function endHold() {
    if (hold.current !== null) {
      window.clearTimeout(hold.current)
      hold.current = null
    }
    onHoldEnd()
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    if (dragging.current) {
      dragging.current = false
      onLayerUp?.()
      return
    }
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

  const diameter = brushRadius > 0 ? ((brushRadius * 2 * Math.min(width, height)) / width) * 100 : 0

  return (
    <div
      ref={boxRef}
      className="relative w-full touch-manipulation select-none overflow-hidden bg-[#d5dee6]"
      style={{ aspectRatio: `${width} / ${height}` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={() => {
        setCursor(null)
        endHold()
      }}
      onPointerCancel={endHold}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="รูปที่แต่งแล้ว" />
      <canvas ref={glRef} className="invisible absolute inset-0 h-full w-full" aria-hidden="true" />
      {cursor && diameter > 0 ? (
        <div
          data-brush-cursor=""
          aria-hidden="true"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
          style={{ left: `${(cursor.x / width) * 100}%`, top: `${(cursor.y / height) * 100}%`, width: `${diameter}%`, aspectRatio: "1" }}
        />
      ) : null}
    </div>
  )
}
