/*
 * The four small GPTs of the lesson tokens/position: one or two layers, with and without position vectors.
 * Weights are trained offline (scripts/data/tokens/position.py, seeded); every forward pass runs in the browser.
 */
import type { LoadedWeights } from "@/engine"

export type Layers = 1 | 2
export type Kind = "pos" | "nopos"
export type Models = Record<`${Layers}-${Kind}`, LoadedWeights>

export const UNK = "□"
export const modelUrl = (layers: Layers, kind: Kind) => `/data/tokens/position/${layers}l-${kind}.bin`
export const LOAD_FAILED = "小模型没加载出来，可以刷新页面再试。"

/** Characters the small vocabulary doesn't have become UNK. */
export function encode(m: LoadedWeights, text: string): number[] {
  const tok = m.tokenizer!
  return tok.encode(Array.from(text, (c) => (tok.has(c) ? c : UNK)).join(""))
}

export interface Next {
  ch: string
  p: number
}

/** The distribution over the next character after `context`. */
export function distribution(m: LoadedWeights, context: string): Float32Array {
  return m.model.nextTokenProbs(encode(m, context))
}

/** The k likeliest next characters, likeliest first. */
export function topK(m: LoadedWeights, dist: Float32Array, k = 5): Next[] {
  const order = Array.from(dist.keys()).sort((a, b) => dist[b] - dist[a])
  return order.slice(0, k).map((i) => ({ ch: m.tokenizer!.decode([i]), p: dist[i] }))
}

/** Total variation distance between two distributions: 0 = identical, 1 = nothing shared. */
export function distance(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  return s / 2
}
