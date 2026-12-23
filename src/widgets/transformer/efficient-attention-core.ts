/** transformer/efficient-attention: who may read whom, what that costs, and the copy task of 「我的模型」. */
import { CharTokenizer, GPT, rng, type TrainerSetup } from "@/engine"

export type Pattern = "full" | "window" | "sparse"
export const POSITIONS = 24
export const QUERY_HEADS = 8

/** May position r read position c? `window` counts the position itself; sparse adds every `window`-th column. */
export function reads(pattern: Pattern, window: number, r: number, c: number): boolean {
  if (c > r) return false
  if (pattern === "full") return true
  const near = r - c < window
  return pattern === "window" ? near : near || c % window === 0
}

/** Scores computed for n positions: the cells that are read. */
export function cells(pattern: Pattern, window: number, n = POSITIONS): number {
  let sum = 0
  for (let r = 0; r < n; r++) for (let c = 0; c <= r; c++) if (reads(pattern, window, r, c)) sum++
  return sum
}

/** Positions whose keys and values must be kept to write the next token after n of them. */
export function kept(pattern: Pattern, window: number, n = POSITIONS): number {
  if (pattern === "full") return n
  let k = 0
  // a position is kept while some later one may still read it
  for (let c = 0; c < n; c++) if (reads(pattern, window, n, c) || (pattern === "sparse" && c % window === 0)) k++
  return k
}

/** Key and value vectors kept per layer: positions × shared heads × 2. */
export const cacheVectors = (pattern: Pattern, window: number, kvHeads: number, n = POSITIONS) => kept(pattern, window, n) * kvHeads * 2

/** How far back information can travel through `layers` windows: one window's reach per layer. */
export const reach = (window: number, layers: number) => layers * (window - 1)

// ── 「我的模型」: copy three symbols ──
export const SYMBOLS = "甲乙丙丁戊己"
export const HELD_OUT = 40

const all = () => {
  const out: string[] = []
  for (const a of SYMBOLS) for (const b of SYMBOLS) for (const c of SYMBOLS) out.push(a + b + c)
  return out
}
/** The strings the model never sees in training, and the ones it does. */
export function split() {
  const shuffled = rng(7).shuffle(all())
  return { test: shuffled.slice(0, HELD_OUT), train: shuffled.slice(HELD_OUT) }
}
export function corpus(): string {
  const { train } = split()
  const r = rng(8)
  return Array.from({ length: 1500 }, () => {
    const s = r.choice(train)
    return `${s}=${s}\n`
  }).join("")
}

export const MODEL = { nLayer: 2, nHead: 4, nEmbd: 32, blockSize: 16 }
export const TRAIN = { batchSize: 16, lr: 6e-3 }
export const MAX_STEPS = 600
export const PASS = 0.9
export const setup = (seed: number): TrainerSetup => ({ text: corpus(), seed, model: MODEL, train: TRAIN })

/** Of the held-out strings, how many the model copies exactly, taking its most likely symbol each time. */
export function copied(model: GPT, tokenizer: CharTokenizer): { right: number; of: number; sample: { ask: string; got: string }[] } {
  const { test } = split()
  const rows = test.map((s) => {
    const ids = tokenizer.encode(`\n${s}=`)
    let got = ""
    for (let i = 0; i < 3; i++) {
      const p = model.nextTokenProbs(ids)
      let best = 0
      for (let j = 1; j < p.length; j++) if (p[j] > p[best]) best = j
      ids.push(best)
      got += tokenizer.decode([best])
    }
    return { ask: s, got }
  })
  return { right: rows.filter((x) => x.got === x.ask).length, of: test.length, sample: rows.slice(0, 4) }
}
