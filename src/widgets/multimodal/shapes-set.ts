/**
 * The picture set chapter 5.2 shares (vit, clip, vlm): small 24×24 pictures of one to four things of one colour
 * and one shape, drawn by this file for both the page and the training scripts, with a generated caption.
 * No imports, so node can run it for scripts/data/multimodal/export-set.ts.
 */
export const SIDE = 24
export const COLORS = ["红", "绿", "蓝", "黄"] as const
export const SHAPES = ["圆", "方块", "三角"] as const
export const COUNTS = [1, 2, 3, 4] as const
/** How the three input channels code each colour. */
export const CHANNELS = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 0],
]
const COUNT_WORD = ["一", "两", "三", "四"]

export interface Spec {
  color: number
  shape: number
  /** 0..3, meaning 1..4 things. */
  count: number
  seed: number
}

/** Six of the 48 combinations no model of this chapter is trained on: [color, shape, count]. */
export const HELD_OUT: [number, number, number][] = [
  [0, 2, 1],
  [1, 0, 2],
  [2, 1, 3],
  [3, 2, 0],
  [0, 1, 2],
  [2, 0, 1],
]
export const isHeldOut = (s: Pick<Spec, "color" | "shape" | "count">) => HELD_OUT.some(([c, h, n]) => c === s.color && h === s.shape && n === s.count)

export const caption = (s: Pick<Spec, "color" | "shape" | "count">) => `${COUNT_WORD[s.count]}个${COLORS[s.color]}色${SHAPES[s.shape]}`
export const countWord = (count: number) => COUNT_WORD[count]

function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Thing {
  x: number
  y: number
  r: number
}

/** Where the things are: distinct quarters of the picture, a little jitter in place and size. */
export function things(s: Spec): Thing[] {
  const next = mulberry(s.seed * 7919 + 13)
  const quarters = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[quarters[i], quarters[j]] = [quarters[j], quarters[i]]
  }
  return quarters.slice(0, s.count + 1).map((q) => ({
    x: (q % 2) * 12 + 6 + (next() - 0.5) * 2,
    y: Math.floor(q / 2) * 12 + 6 + (next() - 0.5) * 2,
    r: 3.8 + next() * 1.2,
  }))
}

function inside(shape: number, t: Thing, x: number, y: number) {
  const dx = x - t.x
  const dy = y - t.y
  if (shape === 0) return dx * dx + dy * dy <= t.r * t.r
  if (shape === 1) return Math.abs(dx) <= t.r * 0.86 && Math.abs(dy) <= t.r * 0.86
  // a triangle: apex up, base down
  return dy >= -t.r && dy <= t.r * 0.8 && Math.abs(dx) <= ((dy + t.r) / (1.8 * t.r)) * t.r * 1.1
}

/** How much of each pixel is covered, 0..1, row by row (3×3 samples per pixel). */
export function coverage(s: Spec): number[] {
  const all = things(s)
  return Array.from({ length: SIDE * SIDE }, (_, p) => {
    const px = p % SIDE
    const py = Math.floor(p / SIDE)
    let hit = 0
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (all.some((t) => inside(s.shape, t, px + (i + 0.5) / 3, py + (j + 0.5) / 3))) hit++
    return hit / 9
  })
}

/** Shared 8-bit input for export and browser inference: SIDE×SIDE×3 numbers, the colour code times coverage plus a little noise. */
export function pixelBytes(s: Spec): number[] {
  const cov = coverage(s)
  const next = mulberry(s.seed * 104729 + 1)
  const out: number[] = []
  for (const c of cov) for (let k = 0; k < 3; k++) {
    const value = c * CHANNELS[s.color][k] + (next() - 0.5) * 0.1
    out.push(Math.round(255 * Math.min(1, Math.max(0, value))))
  }
  return out
}

export const pixels = (s: Spec) => pixelBytes(s).map((v) => v / 255)

/** The `i`-th picture of a seeded stream; `held` picks from the held-out combinations or from the others. */
export function specAt(i: number, held = false): Spec {
  const next = mulberry(i * 31 + (held ? 999331 : 5))
  for (;;) {
    const s = { color: Math.floor(next() * 4), shape: Math.floor(next() * 3), count: Math.floor(next() * 4), seed: i + (held ? 500000 : 0) }
    if (isHeldOut(s) === held) return s
  }
}

/** Test pictures start here; training uses 0..TRAIN-1. */
export const TRAIN = 12000
export const TEST_FROM = 100000
