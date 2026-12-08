import { DATA } from "./seq2seq-data"

/*
 * 「一个向量装得下几个数字」: the numbers behind the experiment. Real models trained offline by
 * scripts/data/representations/seq2seq.py (PyTorch, fixed seeds): for every vector size d and string length n, one
 * plain encoder-decoder (the decoder gets only the encoder's last state) and one with a look-back (the decoder may
 * read every encoder state at every step, additive alignment of Bahdanau et al. 2014). The task is copying n random
 * digits; the test is 2000 fresh strings decoded greedily. seq2seq-data.ts is generated: do not edit it.
 */

export interface Example {
  input: number[]
  output: number[]
  /** attention[i][j]: the weight the decoder put on input position j when it produced output i (look-back models only). */
  attention?: number[][]
}

export interface Run {
  perPosition: number[]
  tokenAcc: number
  exactAcc: number
  params: number
  finalTrainLoss: number
  examples: Example[]
}

export interface Seq2SeqData {
  meta: { task: string; steps: number; batch: number; lr: number; emb: number; nTest: number; torch: string; ds: number[]; ns: number[]; seedRule: string }
  runs: Record<string, Run>
}

export type Mode = "plain" | "attn"

export const MODES: Mode[] = ["plain", "attn"]
export const MODE_LABEL: Record<Mode, string> = { plain: "只给最后一个向量", attn: "每一步回看所有位置" }

export const SIZES: number[] = DATA.meta.ds
export const LENGTHS: number[] = DATA.meta.ns
export const META = DATA.meta
export const DIGITS = 10

/** Chance level for one digit. */
export const CHANCE = 1 / DIGITS

export function run(d: number, n: number, mode: Mode): Run {
  const r = DATA.runs[`${d}-${n}-${mode}`]
  if (!r) throw new Error(`no run for d=${d}, n=${n}, ${mode}`)
  return r
}

/** Digit accuracy against string length at a fixed vector size: one point per length in the grid. */
export function curve(d: number, mode: Mode): (readonly [number, number])[] {
  return LENGTHS.map((n) => [n, run(d, n, mode).tokenAcc] as const)
}

/** The bar a goal or a sentence in the text calls "copied correctly": at least this share of digits right. */
export const GOOD = 0.95

/** The longest string in the grid that this vector size copies at GOOD or better, or 0 if even the shortest fails. */
export function longestGood(d: number, mode: Mode): number {
  let best = 0
  for (const n of LENGTHS) if (run(d, n, mode).tokenAcc >= GOOD) best = n
  return best
}

export const EXAMPLES = 3

export const fPct = (v: number) => `${(v * 100).toFixed(1).replace(/\.0$/, "")}%`
/** A whole-percent form for prose: 0.995 -> 99.5%, 1 -> 100%. */
export const pct = (v: number) => fPct(v)
