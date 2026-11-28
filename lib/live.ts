import { faceFade, stepEuro, type Euro } from "./runtime"
import type { Point } from "./topology"
import { identityFaceAdjust, type FaceAdjust } from "./types"

export const LIVE_PREVIEW_LONG_EDGE = 480

export function livePreviewSize(width: number, height: number): { width: number; height: number } {
  const long = Math.max(width, height)
  if (long <= LIVE_PREVIEW_LONG_EDGE) return { width: Math.max(1, width), height: Math.max(1, height) }
  const scale = LIVE_PREVIEW_LONG_EDGE / long
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export function fadePoints(points: Point[] | null, missingMs: number): Point[] | null {
  if (!points || faceFade(missingMs) === 0) return null
  return points
}

export function scaleAdjust(adjust: FaceAdjust, fade: number): FaceAdjust {
  const identity = identityFaceAdjust()
  if (fade >= 1) return adjust
  if (fade <= 0) return identity
  const mix = (value: number, base: number) => base + (value - base) * fade
  return {
    skin: {
      smooth: mix(adjust.skin.smooth, identity.skin.smooth),
      texture: mix(adjust.skin.texture, identity.skin.texture),
      even: mix(adjust.skin.even, identity.skin.even),
      whiten: mix(adjust.skin.whiten ?? 0, identity.skin.whiten),
    },
    shape: {
      jaw: mix(adjust.shape.jaw, 0),
      cheek: mix(adjust.shape.cheek, 0),
      chin: mix(adjust.shape.chin, 0),
      forehead: mix(adjust.shape.forehead, 0),
      nose: mix(adjust.shape.nose, 0),
      eye: mix(adjust.shape.eye, 0),
      lip: mix(adjust.shape.lip, 0),
    },
    makeup: {
      lip: { hex: adjust.makeup.lip.hex, amount: mix(adjust.makeup.lip.amount, 0) },
      blush: { hex: adjust.makeup.blush.hex, amount: mix(adjust.makeup.blush.amount, 0) },
      shadow: { hex: adjust.makeup.shadow.hex, amount: mix(adjust.makeup.shadow.amount, 0) },
      liner: mix(adjust.makeup.liner, 0),
      brow: mix(adjust.makeup.brow, 0),
      teeth: mix(adjust.makeup.teeth, 0),
      eyeBright: mix(adjust.makeup.eyeBright, 0),
    },
  }
}

export function smoothPoints(state: Euro[][] | null, points: Point[], dt: number): { state: Euro[][]; points: Point[] } {
  const next = points.map((point, index) => {
    const prior = state?.[index]
    const x = stepEuro(prior?.[0] ?? { minCutoff: 1.2, beta: 0.04, value: null }, point.x, dt)
    const y = stepEuro(prior?.[1] ?? { minCutoff: 1.2, beta: 0.04, value: null }, point.y, dt)
    return { state: [x, y], point: { x: x.value ?? point.x, y: y.value ?? point.y } }
  })
  return { state: next.map((item) => item.state), points: next.map((item) => item.point) }
}
