/*
 * Every number the attention/qkv film puts on screen, computed from the lesson's own model and data: the trained
 * weights (THREE, 208 parameters) run on the row the lesson opens with, 甲3 乙7 丙1 丁5 问乙, through the same
 * runModel the experiments call. Nothing here is typed in by hand; film.test.ts holds these to the model and to
 * what the narration says about them.
 */
import { rng, type Rng } from "@/engine/rng"
import { dot, matVec, softmaxVec, type Mat, type Vec } from "@/engine/attention-head"
import { NAMES, inputsOf, runModel, targetIndex, tokensOf, type Example } from "@/widgets/attention/qkv-task"
import { SEED_SPREAD, STATS, THREE, TIED_KV, TRAINING, WIDE_STATS, WIDE_TRAINING } from "@/widgets/attention/qkv-weights"
import { FIRST, pct } from "@/widgets/attention/qkv-shared"
import { percent } from "@/widgets/attention/AttentionBars"

export { fmt } from "@/widgets/attention/qkv-shared"
export { percent, pct }

// ── chapters 1–3: one row, one attention step ────────────────────────────────

export const EX: Example = FIRST
export const RUN = runModel(THREE, EX)
export const TOKENS = tokensOf(EX)
/** the entry the question asks for (乙7) */
export const TARGET = targetIndex(EX)
/** the question's position (问乙) */
export const ASKER = TOKENS.length - 1
export const HEAD = RUN.head
export const DK = TRAINING.dk
export const D_MODEL = TRAINING.dModel
/** the question position's own vector: the six numbers the card unfolds into */
export const X_ASK = RUN.xs[ASKER]
/** the one dot product shown slowly: the question's query with 乙7's key, term by term */
export const PRODUCTS = HEAD.q[ASKER].map((x, i) => x * HEAD.k[TARGET][i])

// ── chapter 2: the three matrices before and after training ─────────────────

const normals = (r: Rng, n: number, std: number) => Array.from({ length: n }, () => Math.fround(r.normal(0, std)))
const rows = (flat: number[], n: number, d: number): Mat => Array.from({ length: n }, (_, i) => flat.slice(i * d, (i + 1) * d))

/**
 * The three matrices as training started: the training script's own draws (scripts/data/attention/qkv-train.ts,
 * init()), replayed in the same order from the same seed. film.test.ts checks them against train() with 0 steps.
 */
export const INIT = (() => {
  const d = D_MODEL
  const r = rng(TRAINING.seed).fork()
  normals(r, NAMES.length * d, 1) // the names' vectors
  normals(r, 11 * d, 1) // the digits' and 「问」's vectors
  const W = normals(r, 3 * DK * d, 1 / Math.sqrt(d)) // q | k | v, stacked
  return { Wq: rows(W.slice(0, DK * d), DK, d), Wk: rows(W.slice(DK * d, 2 * DK * d), DK, d), Wv: rows(W.slice(2 * DK * d), DK, d) }
})()
export const TRAINED = { Wq: THREE.Wq, Wk: THREE.Wk, Wv: THREE.Wv }

// ── chapter 4: why keys and values are kept apart ───────────────────────────

/** The same row with 乙's digit changed: 乙7 → 乙4. */
export const EDIT_DIGIT = 4
export const EX_EDIT: Example = { ...EX, entries: EX.entries.map((e, i) => (i === TARGET ? { ...e, digit: EDIT_DIGIT } : e)) }
export const RUN_EDIT = runModel(THREE, EX_EDIT)
const distance = (a: Vec, b: Vec) => Math.hypot(...a.map((x, i) => x - b[i]))
/** How far 乙's key and value move when its digit changes (straight-line distance). */
export const KEY_MOVE = distance(HEAD.k[TARGET], RUN_EDIT.head.k[TARGET])
export const VALUE_MOVE = distance(HEAD.v[TARGET], RUN_EDIT.head.v[TARGET])

/** 乙7's key in the model trained with one matrix for keys and values: there it is its value too. */
export const TIED_KEY = matVec(TIED_KV.Wk, inputsOf(TIED_KV, EX)[TARGET])
/** that model's one matrix for keys and values */
export const TIED_W = TIED_KV.Wk

// ── the narration's statistics, the lesson's own numbers ─────────────────────

export const STAT = {
  /** 1000 rows the model never saw in training */
  tests: STATS.three.unseen.n,
  /** mean weight on the asked entry over those rows: 「百分之九十八」 */
  weightOnTarget: STATS.three.unseen.weightOnTarget,
  threeAccuracy: STATS.three.unseen.accuracy,
  /** keys and values sharing one matrix from the start, same width, the lesson's seed: 「五到七成」 */
  tiedAccuracy: STATS.tiedKv.unseen.accuracy,
  trainingSeed: TRAINING.seed,
  /** the same set-up retrained with five other seeds: lowest and highest */
  tiedOtherSeeds: SEED_SPREAD.tiedKv,
  otherSeedCount: SEED_SPREAD.seeds.length,
  /** the same, wider: 「也能学会」 */
  wideTiedAccuracy: WIDE_STATS.tiedKv.unseen.accuracy,
  dModel: TRAINING.dModel,
  wideDModel: WIDE_TRAINING.dModel,
  wideDk: WIDE_TRAINING.dk,
  steps: TRAINING.steps,
}

// ── chapter 5: dot products of random vectors ────────────────────────────────

/** The paper's assumption (footnote to 3.2.1): every number of q and k independent, mean 0, variance 1. */
export const DIMS = [4, 32, 256] as const
const PAIRS = 2000
const KEYS = 8
/** Histogram of q·k / √d_k: bins over [−Z, Z]. Unscaled q·k is the same histogram stretched by √d_k. */
export const Z = 4
const BINS = 32

export interface DimSample {
  dk: number
  /** measured variance of q·k over the pairs (the assumption predicts d_k) */
  variance: number
  /** counts per bin of q·k / √d_k, divided by the largest */
  shape: number[]
  /** one query against eight keys: softmax of the raw dot products, and of the scaled ones */
  raw: number[]
  scaled: number[]
}

let dimCache: DimSample[] | null = null
/** Drawn once, on first use (about a million normal draws). Seeded: the same picture every time. */
export function dimSamples(): DimSample[] {
  if (dimCache) return dimCache
  dimCache = DIMS.map((dk, i) => {
    const r = rng(1706 + i)
    const vec = () => Array.from({ length: dk }, () => r.normal(0, 1))
    const counts = new Array<number>(BINS).fill(0)
    let sum = 0
    let sq = 0
    for (let p = 0; p < PAIRS; p++) {
      const s = dot(vec(), vec())
      sum += s
      sq += s * s
      const z = s / Math.sqrt(dk)
      const bin = Math.floor(((z + Z) / (2 * Z)) * BINS)
      if (bin >= 0 && bin < BINS) counts[bin]++
    }
    const mean = sum / PAIRS
    const top = Math.max(...counts)
    const q = vec()
    const dots = Array.from({ length: KEYS }, () => dot(q, vec()))
    return {
      dk,
      variance: sq / PAIRS - mean * mean,
      shape: counts.map((c) => c / top),
      raw: softmaxVec(dots),
      scaled: softmaxVec(dots.map((s) => s / Math.sqrt(dk))),
    }
  })
  return dimCache
}
export const HIST = { bins: BINS, pairs: PAIRS, keys: KEYS }
