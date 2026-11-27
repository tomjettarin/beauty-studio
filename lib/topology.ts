export type Point = { x: number; y: number }

export const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176,
  149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
] as const

export const LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246] as const
export const RIGHT_EYE = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466] as const
export const OUTER_LIP = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185] as const
export const INNER_LIP = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191] as const
export const LEFT_BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46] as const
export const RIGHT_BROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276] as const

export const IRIS_LEFT = 468
export const IRIS_RIGHT = 473
export const NOSE_LEFT = 98
export const NOSE_RIGHT = 327
export const CHIN = 152
export const FOREHEAD = 10
export const LEFT_CHEEK = 50
export const RIGHT_CHEEK = 280
export const LEFT_JAW = 172
export const RIGHT_JAW = 397
export const LEFT_EYE_OUTER = 33
export const RIGHT_EYE_OUTER = 263
export const UPPER_LIP = 13
export const LOWER_LIP = 14
export const NOSE_TIP = 1

export function interocular(points: Point[]): number {
  return distance(points[LEFT_EYE_OUTER], points[RIGHT_EYE_OUTER])
}

export function mouthCenter(points: Point[]): Point {
  return midpoint(points[UPPER_LIP], points[LOWER_LIP])
}

export function mouthHeight(points: Point[]): number {
  return distance(points[UPPER_LIP], points[LOWER_LIP])
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
