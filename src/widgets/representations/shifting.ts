import { PIXELS, POOL, changedCount, convolve, maxGap, maxPool, shift, strongest, type Img, type Kernel } from "./cnn"

/*
 * 「把图挪一挪」: the picture moved by (dx, dy), what its feature map and its pooled map do, measured against the
 * unmoved ones. One function, so the experiment, the text's numbers and the film quote the same figures.
 */

/** The shifts the experiment allows: the ten digits keep every stroke inside the picture up to this many pixels. */
export const MAX_SHIFT = 3

export interface ShiftReport {
  dx: number
  dy: number
  moved: number[]
  map: number[]
  pooled: number[]
  base: { map: number[]; pooled: number[] }
  /** Cells whose grey changed (by more than a tenth) between the unmoved picture and the moved one. */
  changedPixels: number
  /** The moved feature map, moved back by (−dx, −dy), against the unmoved one: the largest gap. 0 means the same picture. */
  mapGap: number
  /** The strongest response before and after. */
  best: { value: number; r: number; c: number }
  bestBase: { value: number; r: number; c: number }
  /** The pooled map against the unmoved pooled map moved by (dx, dy) ÷ 2: null when (dx, dy) is not a whole number of blocks. */
  pooledGap: number | null
  /** Whether the shift is a whole number of pooling blocks in both directions. */
  aligned: boolean
}

export function shiftReport(img: Img, kernel: Kernel, dx: number, dy: number): ShiftReport {
  const moved = shift(img, dx, dy)
  const baseMap = convolve(img, kernel)
  const map = convolve(moved, kernel)
  const basePooled = maxPool(baseMap)
  const pooled = maxPool(map)
  const aligned = dx % POOL === 0 && dy % POOL === 0
  const n = Math.sqrt(pooled.length)
  return {
    dx,
    dy,
    moved,
    map,
    pooled,
    base: { map: baseMap, pooled: basePooled },
    changedPixels: changedCount(img, moved),
    mapGap: maxGap(baseMap, shift(map, -dx, -dy)),
    best: strongest(map),
    bestBase: strongest(baseMap),
    pooledGap: aligned ? maxGap(pooled, shift(basePooled, dx / POOL, dy / POOL, n)) : null,
    aligned,
  }
}

/** How far the moved pooled map is from the unmoved one moved by the nearest whole block (the best an odd shift can do). */
export function pooledNearest(r: ShiftReport): { gap: number; bx: number; by: number } {
  const n = Math.sqrt(r.pooled.length)
  const half = (d: number) => [Math.floor(d / POOL), Math.ceil(d / POOL)]
  let best = { gap: Infinity, bx: 0, by: 0 }
  for (const ax of half(r.dx)) for (const ay of half(r.dy)) {
    const gap = maxGap(r.pooled, shift(r.base.pooled, ax, ay, n))
    if (gap < best.gap) best = { gap, bx: ax, by: ay }
  }
  return best
}

export function pooledMismatch(r: ShiftReport): number {
  return pooledNearest(r).gap
}

export const TOTAL_PIXELS = PIXELS
