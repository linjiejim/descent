/** 生成是什么: the reader marks where new points will fall; the same ruler scores the reader, a memoriser and the truth. */
import { rng } from "@/engine"

export type GuessShape = "moons" | "ring" | "blobs"
export const ROUNDS: { value: GuessShape; label: string }[] = [
  { value: "moons", label: "第一题" },
  { value: "ring", label: "第二题" },
  { value: "blobs", label: "第三题" },
]

export const COLS = 12
export const ROWS = 9
export const CELLS = COLS * ROWS
export const SEEN = 40
export const FRESH = 200
/** Share of the reader's probability spread over every cell, so one surprise costs a finite amount. */
export const LEAK = 0.1

const NOISE = 0.1

export function draw(shape: GuessShape, n: number, seed: number): [number, number][] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    let x: number
    let y: number
    if (shape === "ring") {
      const a = r.next() * 2 * Math.PI
      x = 1.15 * Math.cos(a)
      y = 1.0 * Math.sin(a)
    } else if (shape === "blobs") {
      const k = r.int(3)
      x = [-1.2, 0, 1.2][k] + 0.15 * r.normal(0, 1)
      y = [-0.7, 0.8, -0.7][k] + 0.15 * r.normal(0, 1)
    } else {
      const upper = r.next() < 0.5
      const t = r.next() * Math.PI
      x = upper ? Math.cos(t) - 0.5 : 0.5 - Math.cos(t)
      y = upper ? Math.sin(t) - 0.25 : 0.25 - Math.sin(t)
    }
    return [x + NOISE * r.normal(0, 1), y + NOISE * r.normal(0, 1)]
  })
}

/** Which cell a point is in; row 0 is the top. Points outside the board count in the nearest edge cell. */
export function cellOf([x, y]: [number, number]): number {
  const c = Math.min(COLS - 1, Math.max(0, Math.floor(((x + 2) / 4) * COLS)))
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor(((1.5 - y) / 3) * ROWS)))
  return row * COLS + c
}

export const roundData = (shape: GuessShape) => {
  const seed = ROUNDS.findIndex((r) => r.value === shape) + 11
  return { seen: draw(shape, SEEN, seed), fresh: draw(shape, FRESH, seed + 100) }
}

/** The reader's (or memoriser's) marks as a probability for each cell. */
export function fromMarks(marks: ReadonlySet<number>): number[] {
  if (!marks.size) return Array<number>(CELLS).fill(1 / CELLS)
  return Array.from({ length: CELLS }, (_, i) => (marks.has(i) ? (1 - LEAK) / marks.size : 0) + LEAK / CELLS)
}

/** The distribution the points really come from, counted from 100000 draws. */
export function trueCells(shape: GuessShape): number[] {
  const count = Array<number>(CELLS).fill(0)
  const n = 100000
  for (const p of draw(shape, n, 999)) count[cellOf(p)]++
  return count.map((c) => (c + 0.5) / (n + 0.5 * CELLS))
}

export const memorised = (shape: GuessShape) => new Set(roundData(shape).seen.map(cellOf))

/** Average surprise on new points, in bits: −mean log2 p(cell). Lower is better. */
export function surprise(p: number[], points: [number, number][]): number {
  return -points.reduce((s, q) => s + Math.log2(p[cellOf(q)]), 0) / points.length
}

/** How many of the new points land in a marked cell. */
export const caught = (marks: ReadonlySet<number>, points: [number, number][]) => points.filter((q) => marks.has(cellOf(q))).length

export function roundNumbers(shape: GuessShape) {
  const { fresh } = roundData(shape)
  const mem = memorised(shape)
  return {
    memoCells: mem.size,
    memo: surprise(fromMarks(mem), fresh),
    memoCaught: caught(mem, fresh),
    truth: surprise(trueCells(shape), fresh),
    blank: Math.log2(CELLS),
  }
}
