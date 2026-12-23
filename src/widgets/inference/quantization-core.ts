/*
 * inference/quantization: round the weights of the small 唐诗 GPT of 「先玩五分钟」 to b bits and see what it does.
 * The widget, the film, the numbers script and the tests all call these functions. No DOM: it also runs in Node.
 *
 * Symmetric linear quantization: one scale s = largest |w| / (2^(b−1) − 1) for a group of weights, each weight stored
 * as the integer round(w / s) and read back as integer × s. A group is a whole weight matrix, or one row of it.
 * Only the matrices are rounded; biases and LayerNorm numbers (1-D) stay 32-bit.
 */
import { rng } from "../../engine/rng.ts"
import { GPT } from "../../engine/gpt.ts"
import { noGrad } from "../../engine/tensor.ts"
import { nextTokenDistribution } from "../../engine/sampling.ts"
import type { PlayModel } from "../start/play-model.ts"

export type Grouping = "tensor" | "row"
export const BITS = [8, 4, 3, 2] as const
/** 32 is the model as trained. */
export type Bits = 32 | (typeof BITS)[number]
export const ALL_BITS: Bits[] = [32, ...BITS]

/** The largest integer a b-bit symmetric code uses: 127, 7, 3, 1. */
export const levels = (bits: number): number => 2 ** (bits - 1) - 1
export const usedCodes = (bits: number) => 2 * levels(bits) + 1

/** Integer codes and the scale of one group. */
export function encode(w: ArrayLike<number>, bits: number): { q: Int32Array; scale: number } {
  let max = 0
  for (let i = 0; i < w.length; i++) max = Math.max(max, Math.abs(w[i]))
  const top = levels(bits)
  const scale = max / top || 1
  const q = new Int32Array(w.length)
  for (let i = 0; i < w.length; i++) q[i] = Math.max(-top, Math.min(top, Math.round(w[i] / scale)))
  return { q, scale }
}

/** The weights as they read back after rounding, group by group. */
export function roundWeights(data: Float32Array, groupSize: number, bits: Bits): Float32Array {
  const out = data.slice()
  if (bits === 32) return out
  for (let at = 0; at < data.length; at += groupSize) {
    const { q, scale } = encode(data.subarray(at, at + groupSize), bits)
    for (let i = 0; i < q.length; i++) out[at + i] = q[i] * scale
  }
  return out
}

export function quantize(model: GPT, bits: Bits, grouping: Grouping): GPT {
  const copy = new GPT(model.config, rng(0))
  const state: Record<string, Float32Array> = {}
  for (const [name, t] of model.params) state[name] = t.shape.length < 2 ? t.data.slice() : roundWeights(t.data, grouping === "row" ? t.shape[1] : t.size, bits)
  copy.loadStateDict(state)
  return copy
}

/** Bytes of the weights: matrices at `bits`, their scales and the 1-D numbers at 32 bits. */
export function sizeBytes(model: GPT, bits: Bits, grouping: Grouping): number {
  let bytes = 0
  for (const t of model.params.values()) {
    if (t.shape.length < 2 || bits === 32) bytes += t.size * 4
    else bytes += Math.ceil((t.size * bits) / 8) + (grouping === "row" ? t.shape[0] : 1) * 4
  }
  return bytes
}

/* ---------- held-out loss ---------- */

/** Poems the start model never trained on (the last 366 of its seeded order; scripts/data/start/train-play.ts). */
export const VAL_POEMS = 366
/** How many of them the page scores. */
export const SCORE_POEMS = 100

export function heldOut(play: PlayModel, n = SCORE_POEMS): string[] {
  const order = rng(1).shuffle(play.corpus.poems.map((_, i) => i))
  return order.slice(order.length - VAL_POEMS).slice(0, n).map((i) => play.corpus.poems[i][2])
}

/** Summed cross-entropy (nats) and token count over some held-out poems, each read after a newline. */
export function scorePoems(play: PlayModel, model: GPT, poems: readonly string[]): { sum: number; count: number } {
  let sum = 0
  let count = 0
  for (const text of poems) {
    const ids = [play.nl, ...play.tok.encode(text), play.nl]
    const T = ids.length - 1
    const loss = noGrad(() => model.forward(ids.slice(0, T), 1, T, { targets: ids.slice(1) }).loss!)
    sum += loss.data[0] * T
    count += T
  }
  return { sum, count }
}

export const meanLoss = (play: PlayModel, model: GPT, poems: readonly string[]): number => {
  const s = scorePoems(play, model, poems)
  return s.sum / s.count
}

/* ---------- writing ---------- */

export const MAX_LEN = 26
export const OPENINGS = ["春风", "明月", "山中", "孤舟", "秋夜"]
export const POEMS_PER_CARD = 3

/** Poems from one opening, poem i from its own stream: the same streams for every model, so only the weights differ. */
export function writePoems(play: PlayModel, model: GPT, opening: string, n = POEMS_PER_CARD, seed = 1): string[] {
  const root = rng(seed)
  return Array.from({ length: n }, () => {
    const r = root.fork()
    const ids = play.tok.encode(opening)
    while (ids.length < MAX_LEN) {
      const next = r.categorical(nextTokenDistribution(model.nextTokenLogits([play.nl, ...ids]), {}))
      if (next === play.nl) break
      ids.push(next)
    }
    return play.tok.decode(ids)
  })
}
