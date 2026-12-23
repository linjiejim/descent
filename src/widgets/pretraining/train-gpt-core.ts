/*
 * pretraining/train-gpt: the model the reader trains, and every number the lesson reads off it, in one place.
 * The worker (train-gpt.worker.ts), the reference run (scripts/data/pretraining/train-gpt-run.ts), the widgets,
 * the film and the tests all call these functions. No DOM, no React: it also runs in Node.
 */
import type { GPT } from "../../engine/gpt.ts"
import { rng } from "../../engine/rng.ts"
import type { CharTokenizer } from "../../engine/tokenizer.ts"
import { noGrad } from "../../engine/tensor.ts"

export const CORPUS_URL = "/data/pretraining/train-gpt/couplets.txt"
export const RUN_URL = "/data/pretraining/train-gpt/run.json"
export const LONG_URL = "/data/pretraining/train-gpt/long.json"
export const MODEL_URL = "/data/pretraining/train-gpt/model.json"

/** Rank in 五言绝句 and 五言律诗 for corpus selection, then rank again in complete training lines for scoring. */
export const TOP_CHARS = 300
export const COMMON_CHARS = 50
export const MODEL = { nLayer: 2, nHead: 4, nEmbd: 32, blockSize: 24 }
export const TRAIN = { batchSize: 8, lr: 0.01 }
export const SEED = 1
export const MAX_STEPS = 3200
/** Steps at which the model is looked at: these are the stops of the time line. All are multiples of REPORT_EVERY. */
export const CHECKPOINTS = [0, 25, 50, 100, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3200]
export const REPORT_EVERY = 5
/** Couplets the model is asked to write at each stop, all from the same random stream. */
export const PROBE_SAMPLES = 50
export const PROBE_SEED = 7
/** Batches of held-out text for the validation loss at a stop (the same batches every time). */
export const VAL_BATCHES = 16
/** The openings the time line can show; every character is in the vocabulary (a test checks). */
export const OPENINGS = ["春", "明月", "山中", "一年"]
/** Challenge: both judged at a stop, from the model's own numbers. */
export const GOAL_OK = 0.6
export const GOAL_VAL = 4.3

/** 合格联句: five characters, a comma, five characters, a full stop. */
export const COUPLET = /^[^，。\n]{5}，[^，。\n]{5}。$/

export interface CorpusStats {
  lines: string[]
  /** couplets the trainer learns from (the first nine tenths of the text) */
  trainLines: string[]
  /** couplets it never sees: the last tenth */
  heldLines: string[]
  /** every pair of neighbouring characters inside a half line of the training couplets */
  pairs: Set<string>
  /** training couplets, and their five-character halves */
  whole: Set<string>
  halves: Set<string>
  /** the fifty most frequent characters of the training couplets */
  common: Set<string>
}

const halvesOf = (line: string) => line.split(/[，。]/).filter(Boolean)

export function corpusStats(text: string, valFraction = 0.1): CorpusStats {
  const lines = text.split("\n").filter(Boolean)
  // GPTTrainer holds out the last floor(chars × valFraction) characters; a couplet cut by that line is in neither list
  const all = Array.from(text)
  const cut = all.length - Math.floor(all.length * valFraction)
  const head = all.slice(0, cut).join("")
  const trainLines = head.slice(0, head.lastIndexOf("\n")).split("\n")
  const tail = all.slice(cut).join("")
  const heldLines = tail.slice(tail.indexOf("\n") + 1).split("\n").filter(Boolean)
  const pairs = new Set<string>()
  const halves = new Set<string>()
  const count = new Map<string, number>()
  for (const line of trainLines)
    for (const half of halvesOf(line)) {
      halves.add(half)
      const cs = Array.from(half)
      cs.forEach((c, i) => {
        count.set(c, (count.get(c) ?? 0) + 1)
        if (i) pairs.add(cs[i - 1] + c)
      })
    }
  const common = new Set([...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, COMMON_CHARS).map((x) => x[0]))
  return { lines, trainLines, heldLines, pairs, whole: new Set(trainLines), halves, common }
}

export interface Shares {
  /** share of the sampled couplets that are 合格 */
  ok: number
  /** share with 「，」 as the sixth character, and with 「。」 as the twelfth */
  comma: number
  stop: number
  /** of the Chinese characters written, the share among the fifty most frequent */
  common: number
  /** of the neighbouring pairs written inside half lines, the share that occurs in the training couplets */
  pair: number
}

/**
 * The couplet in one written text (13 tokens: twelve and a newline), or null when the text is not 合格.
 * Every place that decides 合格 goes through here, so the share, the examples and the copy counts agree.
 */
export function coupletOf(text: string): string | null {
  const cs = Array.from(text)
  const line = cs.slice(0, 12).join("")
  return COUPLET.test(line) && (cs.length === 12 || cs[12] === "\n") ? line : null
}

/** Mean training loss of the 25 steps that end at `step`: used by the interactive chart and film. */
export const LOSS_WINDOW = 25
export function trainLossAt(losses: readonly number[], step: number): number | null {
  const part = losses.slice(Math.max(0, step - LOSS_WINDOW), step)
  return step > 0 && part.length ? part.reduce((a, b) => a + b, 0) / part.length : null
}

/** Show only complete windows, so the first point is at LOSS_WINDOW. */
export function trainLossSeries(losses: readonly number[]) {
  return Array.from({ length: Math.floor(losses.length / LOSS_WINDOW) }, (_, i) => {
    const step = (i + 1) * LOSS_WINDOW
    return { step, loss: trainLossAt(losses, step)! }
  })
}

/** The measurements on a list of written texts (13 characters each: a couplet and its newline, if all goes well). */
export function measure(stats: CorpusStats, texts: readonly string[]): Shares {
  let ok = 0
  let comma = 0
  let stop = 0
  let chars = 0
  let common = 0
  let pairs = 0
  let seen = 0
  for (const s of texts) {
    const cs = Array.from(s)
    if (coupletOf(s) !== null) ok++
    if (cs[5] === "，") comma++
    if (cs[11] === "。") stop++
    for (const seg of s.split(/[，。\n]/)) {
      const g = Array.from(seg)
      g.forEach((c, i) => {
        chars++
        if (stats.common.has(c)) common++
        if (i) {
          pairs++
          if (stats.pairs.has(g[i - 1] + c)) seen++
        }
      })
    }
  }
  const n = texts.length
  return { ok: ok / n, comma: comma / n, stop: stop / n, common: chars ? common / chars : 0, pair: pairs ? seen / pairs : 0 }
}

/** Write `n` texts of 13 characters, each starting a new line, from the stream `seed`. */
export function writeCouplets(model: GPT, tok: CharTokenizer, n: number, seed: number): string[] {
  const r = rng(seed)
  const start = tok.encode("\n")
  return noGrad(() => Array.from({ length: n }, () => tok.decode(model.generate(start, 13, r))))
}

/** Continue `opening` to the end of its line (or 30 characters). The same seed at every stop, so stops compare. */
export function continueOpening(model: GPT, tok: CharTokenizer, opening: string, seed: number): string {
  const r = rng(seed)
  const ids = tok.encode("\n" + opening)
  const nl = ids[0]
  return noGrad(() => {
    let out = opening
    while (Array.from(out).length < 30) {
      const next = model.generate(ids, 1, r).at(-1)!
      if (next === nl) break
      ids.push(next)
      out += tok.decode([next])
    }
    return out
  })
}

/** What the page shows about one stop. */
export interface Probe extends Shares {
  step: number
  valLoss: number
  /** 合格 couplets among the samples, without repeats (at most 16), and whether each is a training couplet word for word */
  couplets: { text: string; copied: boolean }[]
  /** one continuation for each of OPENINGS */
  writes: string[]
}

export function probe(model: GPT, tok: CharTokenizer, stats: CorpusStats, step: number, valLoss: number): Probe {
  const texts = writeCouplets(model, tok, PROBE_SAMPLES, PROBE_SEED)
  const good = [...new Set(texts.map(coupletOf).filter((t) => t !== null))]
  return {
    step,
    valLoss,
    ...measure(stats, texts),
    couplets: good.slice(0, 16).map((text) => ({ text, copied: stats.whole.has(text) })),
    writes: OPENINGS.map((o, i) => continueOpening(model, tok, o, PROBE_SEED + 1 + i)),
  }
}

export const passes = (p: Pick<Probe, "ok" | "valLoss">) => p.ok >= GOAL_OK && p.valLoss <= GOAL_VAL

export const pct = (x: number) => `${Math.round(x * 100)}%`
export const loss2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "发散")
