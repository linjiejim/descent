/*
 * What the two experiments of inference/sampling do to the small 唐诗 GPT of 「先玩五分钟」, in one place: the
 * widgets, the numbers script (scripts/data/inference/sampling-numbers.ts), the film and the tests all call these.
 */
import { rng, type Rng } from "../../engine/rng.ts"
import { nextTokenDistribution, type SamplingOptions } from "../../engine/sampling.ts"
import { QUATRAIN, type PlayModel } from "../start/play-model.ts"

/** The opening every number of the lesson starts from. */
export const OPENING = "春风"
/** How many poems one batch writes. */
export const BATCH = 50
/** Seed of the batch: poem i draws from its own stream of rng(BATCH_SEED). */
export const BATCH_SEED = 1
/** How long a poem may grow (opening included) before it is cut off. */
export const MAX_LEN = 28
/** The hand-sampling game keeps only this many candidates (that is top-k). */
export const HAND_K = 8

export const openingIds = (play: PlayModel, opening: string): number[] => Array.from(opening).map((c) => play.tok.encode(c)[0])

/** Raw logits for the next character after a newline and `ids`. */
export const logitsAfter = (play: PlayModel, ids: readonly number[]): Float32Array => play.model.nextTokenLogits([play.nl, ...ids])

export interface Bar {
  id: number
  ch: string
  p: number
}

/** The k most likely characters of a distribution (ties: lower id first). */
export function topBars(play: PlayModel, probs: ArrayLike<number>, k: number): Bar[] {
  const order = Array.from({ length: probs.length }, (_, i) => i).sort((a, b) => probs[b] - probs[a] || a - b)
  return order.slice(0, k).map((id) => ({ id, ch: play.tok.chars[id], p: probs[id] }))
}

/** How many characters still have a probability above zero. */
export const kept = (probs: ArrayLike<number>): number => {
  let n = 0
  for (let i = 0; i < probs.length; i++) if (probs[i] > 0) n++
  return n
}

export const distributionAfter = (play: PlayModel, ids: readonly number[], opts: SamplingOptions): Float32Array => nextTokenDistribution(logitsAfter(play, ids), opts)

/** One whole poem from `opening`: draw until the model ends it with a newline or it reaches MAX_LEN. */
export function writePoem(play: PlayModel, opening: string, opts: SamplingOptions, random: Rng): { text: string; ended: boolean } {
  const ids = openingIds(play, opening)
  let ended = false
  while (ids.length < MAX_LEN) {
    const next = random.categorical(distributionAfter(play, ids, opts))
    if (next === play.nl) {
      ended = true
      break
    }
    ids.push(next)
  }
  return { text: play.tok.decode(ids), ended }
}

/** The random streams of a batch: the same for every setting, so only the setting changes between batches. */
export function batchStreams(seed = BATCH_SEED, n = BATCH): Rng[] {
  const root = rng(seed)
  return Array.from({ length: n }, () => root.fork())
}

export interface BatchStats {
  n: number
  /** how many different poems among the n */
  distinct: number
  /** poems shaped like a 五言绝句: four lines of five with their marks, then a newline */
  shaped: number
}

export const isShaped = (p: { text: string; ended: boolean }): boolean => p.ended && QUATRAIN.test(p.text)

export function batchStats(poems: readonly { text: string; ended: boolean }[]): BatchStats {
  return { n: poems.length, distinct: new Set(poems.map((p) => p.text)).size, shaped: poems.filter(isShaped).length }
}

export const writeBatch = (play: PlayModel, opts: SamplingOptions, opening = OPENING, n = BATCH) =>
  batchStreams(BATCH_SEED, n).map((r) => writePoem(play, opening, opts, r))

/** Which segment of the ruler [0, 1) a number falls in, the segments being the bars in order. */
export function segmentOf(bars: readonly { p: number }[], u: number): number {
  let sum = 0
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].p
    if (u < sum) return i
  }
  return bars.length - 1
}

/** The hand game's ruler: the HAND_K most likely characters at temperature 1, renormalized (top-k). */
export function handBars(play: PlayModel, ids: readonly number[]): Bar[] {
  return topBars(play, distributionAfter(play, ids, { topK: HAND_K }), HAND_K).filter((b) => b.p > 0)
}

/** A line is finished once a mark is drawn, or the line has grown long. */
export const lineDone = (text: string): boolean => /[，。]$/.test(text) || Array.from(text).length >= 8

export const pct = (p: number): string => (p >= 0.0995 ? `${Math.round(p * 100)}%` : p >= 0.00095 ? `${(p * 100).toFixed(1)}%` : p > 0 ? "不到 0.1%" : "0")
