/*
 * attention/attention-cost: the counts, as formulas. Every number the lesson, the film and the experiments show
 * comes from here; attention-cost.test.tsx holds them to what the engine (src/engine) actually does in a run.
 *
 * The model counted is the course's GPT layer (src/engine/gpt.ts): B texts of length T, L layers, h heads, width C.
 *   打分矩阵         T × T cells per head per layer (the engine allocates all of it)
 *   要算的打分       T(T+1)/2 per head per layer (the causal mask leaves the lower triangle)
 *   打分和加权平均   per needed cell C/h multiply-adds to score and C/h to mix → L·C·T(T+1)
 *   注意力的线性层   q, k, v (3C²) and the output projection (C²) per token → 4·C²·L·T
 *   MLP             C → 4C → C per token → 8·C²·L·T
 * Left out: embeddings, layer norms, biases, the final output layer and the softmax's exponentials.
 */

export interface Setup {
  /** tokens per text */
  T: number
  /** layers */
  L: number
  /** width */
  C: number
  /** heads */
  h: number
  /** texts processed at once */
  B: number
  /** true: compute attention in blocks, never holding the whole score matrix (FlashAttention-style) */
  chunked: boolean
}

export const matrixCells = (T: number) => T * T
export const neededScores = (T: number) => (T * (T + 1)) / 2

/** Per layer, one text. Quadratic in T. */
export const coreMacs = (T: number, C: number) => C * T * (T + 1)
/** Per layer, one text. Linear in T. */
export const projMacs = (T: number, C: number) => 4 * C * C * T
/** Per layer, one text, hidden width 4C. Linear in T. */
export const mlpMacs = (T: number, C: number) => 8 * C * C * T
export const layerMacs = (T: number, C: number) => coreMacs(T, C) + projMacs(T, C) + mlpMacs(T, C)

/** The length at which scoring-and-mixing does as much as the MLP: C·T(T+1) = 8C²T. */
export const crossover = (C: number) => 8 * C - 1

/** Bytes per stored number: 16-bit floats, a stated assumption of the lab (the course engine uses 32-bit). */
export const BYTES = 2
/** Numbers in the layers' weight matrices: 12·C² per layer. */
export const layerWeights = (L: number, C: number) => 12 * C * C * L
/** Numbers in the KV cache of one text. */
export const kvNumbers = (T: number, L: number, C: number) => 2 * L * T * C
/** Numbers in one layer's score matrices of one text. Only one layer's is held at a time. */
export const scoreNumbers = (T: number, h: number) => h * T * T

export function cost({ T, L, C, h, B, chunked }: Setup) {
  const core = B * L * coreMacs(T, C)
  const proj = B * L * projMacs(T, C)
  const mlp = B * L * mlpMacs(T, C)
  const weights = layerWeights(L, C)
  const weightBytes = weights * BYTES
  const kvBytes = B * kvNumbers(T, L, C) * BYTES
  const scoreBytes = chunked ? 0 : B * scoreNumbers(T, h) * BYTES
  return { cells: B * L * h * matrixCells(T), core, proj, mlp, macs: core + proj + mlp, weights, weightBytes, kvBytes, scoreBytes, bytes: weightBytes + kvBytes + scoreBytes }
}

// ── the build game ───────────────────────────────────────────────────────────

/** The budget: memory in bytes, multiply-adds of one pass. Numbers of the game, not of any product. */
export const BUDGET = { bytes: 24e9, macs: 2e14 }
/** A floor on the model, so it cannot be shrunk away. */
export const MIN_WEIGHTS = 8e7
/** 「一本书」 in the game: a hundred thousand characters, one token each. */
export const BOOK = 100_000

export const LENGTHS = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072]
export const WIDTHS = [256, 512, 768, 1024, 1536, 2048]
export const HEADS = [1, 2, 4, 8, 16]
export const BATCHES = [1, 2, 4, 8, 16]
export const MAX_LAYERS = 32

export const START: Setup = { T: 8192, L: 12, C: 768, h: 8, B: 1, chunked: false }

export const within = (s: Setup) => {
  const c = cost(s)
  return c.bytes <= BUDGET.bytes && c.macs <= BUDGET.macs && c.weights >= MIN_WEIGHTS
}

export const GOALS = {
  book: (s: Setup) => within(s) && s.T >= BOOK,
  eight: (s: Setup) => within(s) && s.B >= 8 && s.T >= 32768,
  whole: (s: Setup) => within(s) && !s.chunked && s.B >= 8 && s.T >= 16384,
}

// ── writing numbers ──────────────────────────────────────────────────────────

const trim = (x: number) => String(Number(x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)))

/** 1.69e14 → 「169 万亿」. */
export function big(x: number): string {
  if (x >= 1e12) return `${trim(x / 1e12)} 万亿`
  if (x >= 1e8) return `${trim(x / 1e8)} 亿`
  if (x >= 1e4) return `${trim(x / 1e4)} 万`
  return `${Math.round(x)}`
}

/** Bytes with decimal units: 1 GB = 10⁹ B. */
export function gb(x: number): string {
  if (x >= 1e9) return `${trim(x / 1e9)} GB`
  if (x >= 1e6) return `${trim(x / 1e6)} MB`
  return `${trim(x / 1e3)} KB`
}
