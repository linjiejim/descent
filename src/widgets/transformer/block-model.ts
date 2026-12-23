/*
 * transformer/block: one block of the small poem model of start/play, taken apart. The model, its weights and its
 * tokenizer are the ones src/widgets/start/play-model.ts loads; everything here runs the engine's own ops in the
 * order blockForward runs them (block.test.tsx holds it to model.forward, number for number).
 *
 * `off` names parts of blocks to leave out at inference time: "0:attn", "1:mlp", "0:norm" (layer, part). Leaving
 * out attention or the MLP means adding nothing to the residual stream; leaving out the normalization means both
 * of that layer's LayerNorms hand their input on unchanged. Nothing is retrained.
 */
import { add, causalSelfAttention, crossEntropy, embedding, gelu, layerNorm, linear, noGrad, rng, tensor, type GPT, type Tensor } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"

export const SENTENCE = "床前看月光，"
/** The character the step-through swaps, and what it puts there: 床前看月光 → 床头看月光. */
export const SWAP_FROM = "前"
export const SWAP_TO = "头"

export const PARTS = ["attn", "mlp", "norm"] as const
export type Part = (typeof PARTS)[number]
export const PART_NAMES: Record<Part, string> = { attn: "注意力", mlp: "MLP", norm: "归一化" }
export type PartKey = `${number}:${Part}`
export const partName = (key: PartKey) => {
  const [l, p] = key.split(":")
  return `第 ${Number(l) + 1} 层的${PART_NAMES[p as Part]}`
}
export const allParts = (model: GPT): PartKey[] => model.blocks.flatMap((_, l) => PARTS.map((p): PartKey => `${l}:${p}`))

/** The newline that says "a poem starts here", then the sentence: what the model reads. */
export function sentenceIds(play: PlayModel, sentence: string = SENTENCE): number[] {
  return [play.nl, ...play.tok.encode(sentence)]
}

/** Every vector one block computed, rows are positions: [T, C] except hidden [T, 4C] and att [1, nHead, T, T]. */
export interface BlockRun {
  residIn: Float32Array
  norm1: Float32Array
  att: Float32Array
  attnOut: Float32Array
  residMid: Float32Array
  norm2: Float32Array
  hidden: Float32Array
  mlpOut: Float32Array
  residOut: Float32Array
}

export interface Run {
  T: number
  blocks: BlockRun[]
  /** [T, V] */
  logits: Float32Array
}

/** Run the model on `ids`, leaving out the parts in `off`. With nothing off this is model.forward. */
export function run(model: GPT, ids: readonly number[], off: ReadonlySet<PartKey> = new Set()): Run {
  const T = ids.length
  const { nHead, nEmbd: C } = model.config
  return noGrad(() => {
    let x: Tensor = add(embedding(model.wte, ids), embedding(model.wpe, Int32Array.from({ length: T }, (_, i) => i)))
    const blocks: BlockRun[] = []
    model.blocks.forEach((blk, l) => {
      const residIn = x.data
      const bare = off.has(`${l}:norm`)
      const norm1 = bare ? x : layerNorm(x, blk.ln1w, blk.ln1b)
      const attn = causalSelfAttention(linear(norm1, blk.attnW, blk.attnB), 1, T, nHead)
      const attnOut = off.has(`${l}:attn`) ? tensor(new Float32Array(T * C), [T, C]) : linear(attn.y, blk.projW, blk.projB)
      const mid = add(x, attnOut)
      const norm2 = bare ? mid : layerNorm(mid, blk.ln2w, blk.ln2b)
      const hidden = gelu(linear(norm2, blk.fcW, blk.fcB))
      const mlpOut = off.has(`${l}:mlp`) ? tensor(new Float32Array(T * C), [T, C]) : linear(hidden, blk.fcProjW, blk.fcProjB)
      x = add(mid, mlpOut)
      blocks.push({ residIn, norm1: norm1.data, att: attn.att, attnOut: attnOut.data, residMid: mid.data, norm2: norm2.data, hidden: hidden.data, mlpOut: mlpOut.data, residOut: x.data })
    })
    const logits = linear(layerNorm(x, model.lnfW, model.lnfB), model.wte, null).data
    return { T, blocks, logits }
  })
}

// ---------- reading a run ----------

export const row = (a: Float32Array, t: number, C: number): Float32Array => a.subarray(t * C, (t + 1) * C)
export const length = (v: ArrayLike<number>): number => Math.sqrt(Array.from(v).reduce((s, x) => s + x * x, 0))
export const mean = (v: ArrayLike<number>): number => Array.from(v).reduce((s, x) => s + x, 0) / v.length
export function std(v: ArrayLike<number>): number {
  const m = mean(v)
  return Math.sqrt(Array.from(v).reduce((s, x) => s + (x - m) ** 2, 0) / v.length)
}
/** How far each position's vector moved between two runs' copies of the same quantity. */
export function moved(a: Float32Array, b: Float32Array, C: number): number[] {
  return Array.from({ length: a.length / C }, (_, t) => length(row(a, t, C).map((x, i) => x - b[t * C + i])))
}
/** Position t's attention weights over positions 0…T−1, averaged over the heads. */
export function meanWeights(att: Float32Array, nHead: number, T: number, t: number): number[] {
  return Array.from({ length: T }, (_, s) => {
    let sum = 0
    for (let h = 0; h < nHead; h++) sum += att[(h * T + t) * T + s]
    return sum / nHead
  })
}

// ---------- the loss on poems the model never trained on ----------

/** Held-out poems, as scripts/data/start/train-play.ts set them aside (seed 1, the last 366 after the shuffle). */
export const SPLIT_SEED = 1
export const VAL_POEMS = 366
/** Poems in one round of the ablation experiment. */
export const BATCH = 48
export const BATCHES = Math.floor(VAL_POEMS / BATCH)

export function heldOut(play: PlayModel): number[] {
  return rng(SPLIT_SEED)
    .shuffle(play.corpus.poems.map((_, i) => i))
    .slice(-VAL_POEMS)
}

export function batchPoems(play: PlayModel, batch: number): number[] {
  const k = batch % BATCHES
  return heldOut(play).slice(k * BATCH, (k + 1) * BATCH)
}

/** One poem: the model reads newline + poem and is scored on every character after it, the closing newline too. */
export function poemLoss(play: PlayModel, poem: number, off: ReadonlySet<PartKey>): { sum: number; n: number } {
  const ids = sentenceIds(play, play.corpus.poems[poem][2])
  const targets = [...ids.slice(1), play.nl]
  const { logits } = run(play.model, ids, off)
  const loss = noGrad(() => crossEntropy(tensor(logits, [ids.length, play.model.config.vocabSize]), targets).item())
  return { sum: loss * targets.length, n: targets.length }
}

/** Mean loss per character over a list of poems. */
export function meanLoss(play: PlayModel, poems: readonly number[], off: ReadonlySet<PartKey> = new Set()): number {
  let sum = 0
  let n = 0
  for (const p of poems) {
    const l = poemLoss(play, p, off)
    sum += l.sum
    n += l.n
  }
  return sum / n
}

/** What the model writes after the sentence with these parts left out, most likely character each time. */
export function continueGreedy(play: PlayModel, off: ReadonlySet<PartKey>, sentence: string = SENTENCE, max = 18): string {
  const ids = sentenceIds(play, sentence)
  const V = play.model.config.vocabSize
  let out = ""
  while (out.length < max && ids.length <= play.model.config.blockSize) {
    const { logits } = run(play.model, ids, off)
    const last = logits.subarray((ids.length - 1) * V)
    let best = 0
    for (let i = 1; i < V; i++) if (last[i] > last[best]) best = i
    if (best === play.nl) break
    ids.push(best)
    out += play.tok.chars[best]
  }
  return out
}

/** Cross-entropy of giving every character the same probability. */
export const uniformLoss = (play: PlayModel) => Math.log(play.model.config.vocabSize)
