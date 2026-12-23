/*
 * The small 唐诗 GPT generating one character at a time, two ways: run the whole context again at every step, or
 * keep each layer's keys and values and run only the new position. Both use the engine's own operations; the only
 * thing written here is attention over a cache, in the same order of additions as the engine, so the two ways
 * give bit-identical numbers (the test says so).
 */
import { add, embedding, gelu, layerNorm, linear } from "../../engine/ops.ts"
import { noGrad, Tensor } from "../../engine/tensor.ts"
import type { GPT, GPTConfig } from "../../engine/gpt.ts"
import type { PlayModel } from "../start/play-model.ts"

/** The line the experiment generates (a newline starts the poem, as everywhere in this model). */
export const LINE = "床前看月光"

export interface KVCache {
  /** how many positions are in the cache */
  len: number
  /** per layer, [blockSize, C] */
  k: Float32Array[]
  v: Float32Array[]
}

export const newCache = (c: GPTConfig): KVCache => ({
  len: 0,
  k: Array.from({ length: c.nLayer }, () => new Float32Array(c.blockSize * c.nEmbd)),
  v: Array.from({ length: c.nLayer }, () => new Float32Array(c.blockSize * c.nEmbd)),
})

/** Run one new token at position cache.len through the model, filling the cache; returns the logits for the next token. */
export function cachedStep(model: GPT, cache: KVCache, id: number): Float32Array {
  const { nHead, nEmbd: C } = model.config
  const hs = C / nHead
  const scale = 1 / Math.sqrt(hs)
  const pos = cache.len
  return noGrad(() => {
    let x = add(embedding(model.wte, [id]), embedding(model.wpe, [pos]))
    model.blocks.forEach((blk, layer) => {
      const qkv = linear(layerNorm(x, blk.ln1w, blk.ln1b), blk.attnW, blk.attnB).data
      cache.k[layer].set(qkv.subarray(C, 2 * C), pos * C)
      cache.v[layer].set(qkv.subarray(2 * C, 3 * C), pos * C)
      const K = cache.k[layer]
      const V = cache.v[layer]
      const y = new Float32Array(C)
      const att = new Float32Array(pos + 1)
      for (let h = 0; h < nHead; h++) {
        const q = h * hs
        let max = -Infinity
        for (let s = 0; s <= pos; s++) {
          let dot = 0
          for (let i = 0; i < hs; i++) dot += qkv[q + i] * K[s * C + h * hs + i]
          att[s] = dot * scale
          if (att[s] > max) max = att[s]
        }
        let sum = 0
        for (let s = 0; s <= pos; s++) {
          att[s] = Math.exp(att[s] - max)
          sum += att[s]
        }
        for (let s = 0; s <= pos; s++) att[s] /= sum
        const out = h * hs
        for (let s = 0; s <= pos; s++) for (let i = 0; i < hs; i++) y[out + i] += att[s] * V[s * C + h * hs + i]
      }
      const mid = add(x, linear(new Tensor(y, [1, C]), blk.projW, blk.projB))
      const hidden = gelu(linear(layerNorm(mid, blk.ln2w, blk.ln2b), blk.fcW, blk.fcB))
      x = add(mid, linear(hidden, blk.fcProjW, blk.fcProjB))
    })
    cache.len = pos + 1
    return linear(layerNorm(x, model.lnfW, model.lnfB), model.wte, null).data
  })
}

/** The ids the model reads for the line: a newline, then its characters. */
export const lineIds = (play: PlayModel, line = LINE): number[] => [play.nl, ...Array.from(line).map((c) => play.tok.encode(c)[0])]

/*
 * Multiply-adds of the matrix products and of attention, for a step that runs positions [from, T) of a context of
 * T tokens (from = 0: everything again; from = T − 1: only the new one). The output layer reads only the last
 * position either way. LayerNorm, GELU and additions are left out: they are a few hundred per position.
 */
export interface Cost {
  /** matrix products inside the blocks */
  blocks: number
  /** dot products of queries with keys and the weighted sum of values */
  attention: number
  /** the output layer: last position times every row of the vocabulary */
  output: number
}

export function stepCost(c: GPTConfig, from: number, T: number): Cost {
  const C = c.nEmbd
  const perPosition = c.nLayer * (3 * C * C + C * C + 4 * C * C + 4 * C * C)
  let attention = 0
  for (let t = from; t < T; t++) attention += c.nLayer * 2 * (t + 1) * C
  return { blocks: perPosition * (T - from), attention, output: c.vocabSize * C }
}

export const total = (x: Cost): number => x.blocks + x.attention + x.output

/** Total over the steps that generate tokens 1…T (step n runs a context of n tokens). */
export function runCost(c: GPTConfig, T: number, cached: boolean): number {
  let s = 0
  for (let n = 1; n <= T; n++) s += total(stepCost(c, cached ? n - 1 : 0, n))
  return s
}

/** Numbers kept in the cache after T positions: a key and a value of C numbers per layer. */
export const cacheNumbers = (c: GPTConfig, T: number): number => 2 * c.nLayer * c.nEmbd * T

export const wan = (n: number): string => (n >= 10_000 ? `${(n / 10_000).toFixed(n >= 100_000 ? 0 : 1)} 万` : String(n))
