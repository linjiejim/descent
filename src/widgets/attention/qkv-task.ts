/*
 * The task the lesson's small model was trained on, and its forward pass.
 *
 * A row of entries, each a name with a digit (甲3 乙7 丙1 丁5), then a question (问乙). At the question the model
 * gives the asked entry's digit (7). One position = one entry: its vector is the name's vector plus the digit's
 * vector; the question's is the name's vector plus the vector of 「问」. One head of standard scaled dot-product
 * attention, no position vectors (the answer doesn't depend on the order), then one linear layer from the head's
 * output to ten scores, one per digit.
 *
 * Imported by the widgets, the tests and the training script (scripts/data/attention/), so it reaches the engine by
 * relative path (Node runs the script without the "@/" alias).
 */
import { attentionHead, matVec, softmaxVec, type HeadResult, type Mat, type Vec } from "../../engine/attention-head.ts"
import type { Rng } from "../../engine/rng.ts"

export const NAMES = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛"] as const
export const DIGITS = 10
/** Row of the second embedding table that stands for 「问」 (rows 0–9 are the digits). */
export const ASK = DIGITS

export interface Entry {
  /** index into NAMES */
  name: number
  digit: number
}

export interface Example {
  entries: Entry[]
  /** the asked name, an index into NAMES; always one of the entries' names */
  ask: number
}

/**
 * Name–digit pairs the training data never contains (甲 never comes with 1, 乙 never with 3 …), so a test can ask
 * about pairings the model has never seen.
 */
export const heldOut = (e: Entry) => e.digit === (2 * e.name + 1) % DIGITS

export function answerOf(ex: Example): number {
  const e = ex.entries.find((x) => x.name === ex.ask)
  if (!e) throw new Error(`asked ${NAMES[ex.ask]}, which isn't in the row`)
  return e.digit
}

/** Index of the entry the question asks for. */
export const targetIndex = (ex: Example) => ex.entries.findIndex((x) => x.name === ex.ask)

/** n entries with different names and random digits, and a question about one of them. */
export function sampleExample(r: Rng, n: number, opts: { avoidHeldOut?: boolean } = {}): Example {
  const names = r.sample(NAMES.length, n)
  const entries = names.map((name) => {
    let digit = r.int(DIGITS)
    while (opts.avoidHeldOut && heldOut({ name, digit })) digit = r.int(DIGITS)
    return { name, digit }
  })
  return { entries, ask: r.choice(names) }
}

/** The tokens as the page writes them: 甲3 … 问乙. */
export function tokensOf(ex: Example): string[] {
  return [...ex.entries.map((e) => `${NAMES[e.name]}${e.digit}`), `问${NAMES[ex.ask]}`]
}

export const exampleKey = (ex: Example) => tokensOf(ex).join(" ")

/** Compact text form for the test sets shipped with the weights: 甲3 乙7 问乙 → "0317/1". */
export const encodeExample = (ex: Example) => `${ex.entries.map((e) => `${e.name}${e.digit}`).join("")}/${ex.ask}`

export function decodeExample(s: string): Example {
  const [row, ask] = s.split("/")
  const entries = Array.from({ length: row.length / 2 }, (_, i) => ({ name: Number(row[2 * i]), digit: Number(row[2 * i + 1]) }))
  return { entries, ask: Number(ask) }
}

export interface QkvWeights {
  /** one row per name, d_model numbers */
  names: Mat
  /** rows 0–9: the digits; row 10: 「问」 */
  seconds: Mat
  /** d_k × d_model each (nn.Linear layout) */
  Wq: Mat
  Wk: Mat
  Wv: Mat
  /** the readout layer, 10 × d_v and 10: the digit scores from the head's output (not the paper's W^O) */
  Wr: Mat
  br: Vec
}

/** Each position's vector: name vector + digit vector (entries) or name vector + 「问」 vector (the question). */
export function inputsOf(w: QkvWeights, ex: Example): Vec[] {
  const plus = (a: Vec, b: Vec) => a.map((x, i) => x + b[i])
  return [...ex.entries.map((e) => plus(w.names[e.name], w.seconds[e.digit])), plus(w.names[ex.ask], w.seconds[ASK])]
}

export interface Run {
  xs: Vec[]
  head: HeadResult
  /** ten scores, one per digit */
  logits: Vec
  probs: Vec
  /** the digit with the highest score */
  pred: number
}

/** The whole forward pass. `swap` replaces any of the three matrices (the lesson's 「拆坏」 experiment). */
export function runModel(w: QkvWeights, ex: Example, swap: Partial<Pick<QkvWeights, "Wq" | "Wk" | "Wv">> = {}): Run {
  const xs = inputsOf(w, ex)
  const head = attentionHead(xs, swap.Wq ?? w.Wq, swap.Wk ?? w.Wk, swap.Wv ?? w.Wv)
  // #region qkv-readout
  const logits = matVec(w.Wr, head.out).map((s, i) => s + w.br[i]) // one score per digit
  const probs = softmaxVec(logits)
  const pred = probs.indexOf(Math.max(...probs)) // the digit the model gives
  // #endregion
  return { xs, head, logits, probs, pred }
}

/** Accuracy and the mean weight on the asked entry, over a set of examples. */
export function evaluate(w: QkvWeights, set: Example[], swap: Partial<Pick<QkvWeights, "Wq" | "Wk" | "Wv">> = {}) {
  let right = 0
  let onTarget = 0
  for (const ex of set) {
    const r = runModel(w, ex, swap)
    if (r.pred === answerOf(ex)) right++
    onTarget += r.head.weights[targetIndex(ex)]
  }
  return { accuracy: right / set.length, weightOnTarget: onTarget / set.length, n: set.length }
}

/**
 * How far a key (or value) moves, on average, when an entry's digit changes by one, against when its name changes
 * to the next one: the division of labour in numbers. Euclidean distance, averaged over every name and digit.
 */
export function shifts(w: QkvWeights, W: Mat): { digit: number; name: number } {
  const at = (n: number, d: number) => matVec(W, w.names[n].map((x, i) => x + w.seconds[d][i]))
  let digit = 0
  let name = 0
  const N = w.names.length
  for (let n = 0; n < N; n++) {
    for (let d = 0; d < DIGITS; d++) {
      const here = at(n, d)
      digit += Math.hypot(...here.map((x, i) => x - at(n, (d + 1) % DIGITS)[i])) / (N * DIGITS)
      name += Math.hypot(...here.map((x, i) => x - at((n + 1) % N, d)[i])) / (N * DIGITS)
    }
  }
  return { digit, name }
}
