"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { FILTER_CATEGORIES, FILTER_LIBRARY, FAVORITE_KEY, RECENT_KEY, DEFAULT_FILTER_AMOUNT, applyFilter, cubeFile, filtersMatching, fitLong, pushRecent, readIdList, rememberLut, toggleFavorite, type Bitmap } from "../lib/filters"
import { parseCube } from "../lib/lut"

type SliderPhase = "drag" | "commit"

type Preview = { id: string | null; image: Bitmap | null }

export function FilterBrowser({
  preview,
  selected,
  onPick,
  onAmount,
}: {
  preview: Preview
  selected: { id: string; amount: number } | null
  onPick: (id: string, amount: number) => void
  onAmount: (amount: number, phase: SliderPhase) => void
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)
  const [view, setView] = useState<"all" | "favorites" | "recent">("all")
  const favorites = useSyncExternalStore(subscribeLists, favoriteSnapshot, emptyList)
  const recent = useSyncExternalStore(subscribeLists, recentSnapshot, emptyList)
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const [liveAmount, setLiveAmount] = useState<number | null>(null)
  useEffect(() => {
    const image = preview.image
    if (!image) return
    let cancel = false
    const small = fitLong(image, 48)
    let index = 0
    const built: Record<string, string> = {}
    const draw = () => {
      if (cancel) return
      const start = performance.now()
      while (index < FILTER_LIBRARY.length && performance.now() - start < 12) {
        const filter = FILTER_LIBRARY[index]
        index += 1
        if (!filter) continue
        built[filter.id] = thumbUrl(applyFilter(small, filter.id, DEFAULT_FILTER_AMOUNT, null))
      }
      setThumbs({ ...built })
      if (index < FILTER_LIBRARY.length) {
        const idle = window.requestIdleCallback
        if (idle) idle(() => draw())
        else window.setTimeout(draw, 16)
      }
    }
    const idle = window.requestIdleCallback
    if (idle) idle(() => draw())
    else window.setTimeout(draw, 16)
    return () => {
      cancel = true
    }
  }, [preview.id, preview.image])
  const shown = filtersMatching(query, category, view === "favorites" ? favorites : null, view === "recent" ? recent : null)
  return (
    <div className="space-y-3">
      <input
        value={query}
        aria-label="ค้นหาฟิลเตอร์"
        placeholder="ค้นหาฟิลเตอร์"
        className="w-full rounded-xl border border-[#c5d0da] bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9c3d55]"
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "ทั้งหมด"],
            ["favorites", "รายการโปรด"],
            ["recent", "ใช้ล่าสุด"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={view === id ? chipOn : chip} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button type="button" className={category === null ? chipOn : chip} onClick={() => setCategory(null)}>
          ทุกหมวด
        </button>
        {FILTER_CATEGORIES.map(([id, label]) => (
          <button key={id} type="button" className={category === id ? chipOn : chip} onClick={() => setCategory(id)}>
            {label}
          </button>
        ))}
      </div>
      {selected ? (
        <label className="block text-sm">
          <span className="flex justify-between">
            ความเข้ม
            <span className="tabular-nums text-[#415062]">{liveAmount ?? selected.amount}</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={liveAmount ?? selected.amount}
            aria-label="ความเข้ม"
            className="mt-1 w-full accent-[#9c3d55]"
            onInput={(event) => {
              const next = Number(event.currentTarget.value)
              setLiveAmount(next)
              onAmount(next, "drag")
            }}
            onPointerUp={(event) => {
              setLiveAmount(null)
              onAmount(Number(event.currentTarget.value), "commit")
            }}
            onKeyUp={(event) => {
              setLiveAmount(null)
              onAmount(Number(event.currentTarget.value), "commit")
            }}
          />
        </label>
      ) : null}
      {shown.length === 0 ? <p className="text-sm text-[#415062]">ไม่พบฟิลเตอร์ที่ค้น</p> : null}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {shown.map((filter) => {
          const active = selected?.id === filter.id
          const saved = favorites.includes(filter.id)
          return (
            <div key={filter.id} className={`overflow-hidden rounded-xl border ${active ? "border-[#9c3d55]" : "border-[#c5d0da]"} bg-white`}>
              <button
                type="button"
                className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9c3d55]"
                onClick={() => {
                  const next = pushRecent(recent, filter.id)
                  window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
                  recentCache = next
                  emitLists()
                  const file = cubeFile(filter.id)
                  if (file) {
                    void fetch(`/luts/${file}`)
                      .then((response) => response.text())
                      .then((text) => {
                        rememberLut(filter.id, parseCube(text))
                        if (preview.image) {
                          const small = fitLong(preview.image, 48)
                          setThumbs((current) => ({ ...current, [filter.id]: thumbUrl(applyFilter(small, filter.id, DEFAULT_FILTER_AMOUNT, null)) }))
                        }
                      })
                      .catch(() => undefined)
                  }
                  onPick(filter.id, selected?.id === filter.id ? selected.amount : DEFAULT_FILTER_AMOUNT)
                }}
              >
                {thumbs[filter.id] ? (
                  // The thumbnail is a data URL of the current photo, generated in this browser.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbs[filter.id]} alt="" className="aspect-square w-full object-cover" />
                ) : (
                  <span className="block aspect-square w-full bg-[#e7edf2]" />
                )}
                <span className="block truncate px-1.5 py-1 text-[11px] text-[#1c2430]">{filter.name}</span>
              </button>
              <button
                type="button"
                aria-pressed={saved}
                aria-label={saved ? `เอา ${filter.name} ออกจากรายการโปรด` : `เก็บ ${filter.name} เป็นรายการโปรด`}
                className="w-full px-1.5 pb-1.5 text-left text-[11px] text-[#9c3d55]"
                onClick={() => {
                  const next = toggleFavorite(favorites, filter.id)
                  window.localStorage.setItem(FAVORITE_KEY, JSON.stringify(next))
                  favoriteCache = next
                  emitLists()
                }}
              >
                {saved ? "เลิกโปรด" : "โปรด"}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function thumbUrl(image: Bitmap): string {
  const canvas = document.createElement("canvas")
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext("2d")
  if (!context) return ""
  const data = context.createImageData(image.width, image.height)
  data.data.set(image.rgba)
  context.putImageData(data, 0, 0)
  return canvas.toDataURL("image/jpeg", 0.72)
}

const listListeners = new Set<() => void>()
const emptyIds: string[] = []
let favoriteCache: string[] | null = null
let recentCache: string[] | null = null

function emitLists() {
  for (const listener of listListeners) listener()
}

function subscribeLists(listener: () => void) {
  listListeners.add(listener)
  return () => {
    listListeners.delete(listener)
  }
}

function favoriteSnapshot(): string[] {
  favoriteCache ??= readIdList(window.localStorage.getItem(FAVORITE_KEY))
  return favoriteCache
}

function recentSnapshot(): string[] {
  recentCache ??= readIdList(window.localStorage.getItem(RECENT_KEY))
  return recentCache
}

function emptyList(): string[] {
  return emptyIds
}

const chip = "shrink-0 rounded-full border border-[#c5d0da] bg-white px-3 py-1.5 text-xs hover:border-[#9c3d55] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3d55]"
const chipOn = "shrink-0 rounded-full bg-[#9c3d55] px-3 py-1.5 text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430]"
