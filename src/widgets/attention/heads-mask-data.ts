/*
 * attention/heads-mask: what the two experiments compute, in one place (the labs, the tests and the numbers the
 * film shows all call these).
 *
 * Experiment 1 uses the poem model of start/play (2 layers, 4 heads, width 64) and its held-out poems.
 * Experiment 2, the case, uses the two runs of scripts/data/attention/heads_mask_train.py: the same small GPT
 * trained twice, the second time without the causal mask.
 */
import { loadWeights, rng, type CharTokenizer, type GPT } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"
import { continueGreedy, lossSum, probsAt, run, top, type HeadKey } from "./heads-mask-model.ts"

export const SENTENCE = "床前看月光，疑是地上霜。"
export const PROMPT = "床前看月光，"

// ---------- experiment 1: the heads ----------

/** As scripts/data/start/train-play.ts set them aside: seed 1, the last 366 after the shuffle. */
export function heldOut(count: number): number[] {
  return rng(1)
    .shuffle(Array.from({ length: count }, (_, i) => i))
    .slice(-366)
}

export const BATCH = 96
export const BATCHES = Math.floor(366 / BATCH)
export const batchPoems = (play: PlayModel, batch: number): number[] => heldOut(play.corpus.poems.length).slice((batch % BATCHES) * BATCH, (batch % BATCHES) * BATCH + BATCH)

/** What the model reads: a newline (a poem starts here), then the text. */
export const ids = (play: Pick<PlayModel, "nl" | "tok">, text: string): number[] => [play.nl, ...play.tok.encode(text)]

/** One poem: the model reads newline + poem and is scored on every character after it, the closing newline too. */
export function poemLoss(play: PlayModel, poem: number, off: ReadonlySet<HeadKey>): { sum: number; n: number } {
  const input = ids(play, play.corpus.poems[poem][2])
  const targets = [...input.slice(1), play.nl]
  return { sum: lossSum(run(play.model, input, { off }), targets), n: targets.length }
}

export function meanLoss(play: PlayModel, poems: readonly number[], off: ReadonlySet<HeadKey> = new Set()): number {
  let sum = 0
  let n = 0
  for (const p of poems) {
    const l = poemLoss(play, p, off)
    sum += l.sum
    n += l.n
  }
  return sum / n
}

/** What the model writes after the opening, most likely character each time, until it ends the poem. */
export function writeOn(play: PlayModel, off: ReadonlySet<HeadKey>, opening: string = PROMPT): string {
  return play.tok.decode(continueGreedy(play.model, ids(play, opening), play.nl, 18, { off }))
}

// ---------- experiment 2: the case ----------

export interface CaseRecord {
  seed: number
  train: { steps: number; batchSize: number; lr: number }
  model: { nLayer: number; nHead: number; nEmbd: number }
  /** held-out poems of these two runs (their own seeded shuffle) */
  valPoems: number[]
  every: number
  runs: Record<"masked" | "unmasked", { causal: boolean; params: number; curve: { step: number; train: number | null; val: number }[] }>
}

export interface Suspect {
  model: GPT
  causal: boolean
}

export interface CaseModels {
  tok: CharTokenizer
  nl: number
  /** 甲 and 乙 */
  runs: [Suspect, Suspect]
  record: CaseRecord
  poems: [string, string, string][]
}

export const CASE_FILES = {
  masked: "/data/attention/heads-mask/masked.bin",
  unmasked: "/data/attention/heads-mask/unmasked.bin",
  record: "/data/attention/heads-mask/record.json",
  corpus: "/data/corpus/tang-wujue.json",
}

export function makeCase(masked: ArrayBuffer, unmasked: ArrayBuffer, record: CaseRecord, poems: [string, string, string][]): CaseModels {
  const a = loadWeights(masked)
  const b = loadWeights(unmasked)
  const tok = a.tokenizer!
  return { tok, nl: tok.encode("\n")[0], runs: [{ model: a.model, causal: true }, { model: b.model, causal: false }], record, poems }
}

export async function loadCase(): Promise<CaseModels> {
  const get = async (url: string) => {
    const r = await fetch(url)
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    return r
  }
  const [a, b, record, corpus] = await Promise.all([
    get(CASE_FILES.masked).then((r) => r.arrayBuffer()),
    get(CASE_FILES.unmasked).then((r) => r.arrayBuffer()),
    get(CASE_FILES.record).then((r) => r.json() as Promise<CaseRecord>),
    get(CASE_FILES.corpus).then((r) => r.json() as Promise<{ poems: [string, string, string][] }>),
  ])
  return makeCase(a, b, record, corpus.poems)
}

/** The held-out poem of round n. */
export const casePoem = (c: CaseModels, round: number) => c.poems[c.record.valPoems[(round * 7) % c.record.valPoems.length]]

/** Both runs continue the first five characters and comma of a held-out poem. */
export function caseWrite(c: CaseModels, which: 0 | 1, text: string): string {
  const { model, causal } = c.runs[which]
  return c.tok.decode(continueGreedy(model, ids(c, text.slice(0, 6)), c.nl, 18, { causal }))
}

/** All heads' weights on the first line (newline + 12 characters). */
export function caseAttention(c: CaseModels, which: 0 | 1, text: string) {
  const { model, causal } = c.runs[which]
  return run(model, ids(c, text.slice(0, 12)), { causal })
}

export interface OnePrediction {
  /** the three likeliest next characters */
  top: { ch: string; p: number }[]
  /** probability given to the character that really comes next */
  right: number
}

/**
 * The prediction for the character after position t of the poem (t = 0 is the newline before it), once with the
 * whole poem fed in and once with the input cut right after position t.
 */
export function predictAt(c: CaseModels, which: 0 | 1, text: string, t: number): { full: OnePrediction; cut: OnePrediction } {
  const { model, causal } = c.runs[which]
  const all = ids(c, text)
  const next = all[t + 1] ?? c.nl
  const read = (input: number[]): OnePrediction => {
    const p = probsAt(run(model, input, { causal }), t)
    return { top: top(p, 3).map((x) => ({ ch: c.tok.chars[x.id], p: x.p })), right: p[next] }
  }
  return { full: read(all), cut: read(all.slice(0, t + 1)) }
}

/** The last point of each recorded curve: training loss (mean of the last steps) and held-out loss. */
export function finalLosses(record: CaseRecord) {
  const last = (k: "masked" | "unmasked") => record.runs[k].curve[record.runs[k].curve.length - 1]
  return [last("masked"), last("unmasked")] as const
}
