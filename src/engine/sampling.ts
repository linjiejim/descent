/**
 * Turning the model's logits for the next token into a choice: temperature, then top-k, then top-p
 * (the same order as Hugging Face's generate). `nextTokenDistribution` gives the final probabilities so a
 * lesson can draw the bars; `sampleNext` draws from them.
 */
import { softmaxRow } from "./ops.ts"
import type { Rng } from "./rng.ts"

export interface SamplingOptions {
  /** 1 = the model's own distribution; < 1 sharper; > 1 flatter; 0 = always the most likely token. Default 1. */
  temperature?: number
  /** keep only the k most likely tokens (ties at the k-th logit are kept). 0 or undefined = off. */
  topK?: number
  /** keep the smallest set of most likely tokens whose probability adds up to at least p. 1 or undefined = off. */
  topP?: number
}

/** Probabilities over the vocabulary after temperature, top-k and top-p (renormalized; removed tokens are 0). */
export function nextTokenDistribution(logits: ArrayLike<number>, opts: SamplingOptions = {}): Float32Array {
  const V = logits.length
  const temperature = opts.temperature ?? 1
  const probs = new Float32Array(V)
  if (temperature <= 0) {
    let best = 0
    for (let i = 1; i < V; i++) if (logits[i] > logits[best]) best = i
    probs[best] = 1
    return probs
  }
  // #region sample-temperature
  const scaled = new Float32Array(V)
  for (let i = 0; i < V; i++) scaled[i] = logits[i] / temperature
  // #endregion
  if (opts.topK && opts.topK > 0 && opts.topK < V) {
    // #region sample-top-k
    const kth = Float32Array.from(scaled).sort().reverse()[opts.topK - 1]
    for (let i = 0; i < V; i++) if (scaled[i] < kth) scaled[i] = -Infinity
    // #endregion
  }
  softmaxRow(scaled, probs)
  if (opts.topP !== undefined && opts.topP < 1) {
    // #region sample-top-p
    const order = Array.from({ length: V }, (_, i) => i).sort((a, b) => probs[b] - probs[a])
    let cumulative = 0
    let keep = 0
    while (keep < V && cumulative < opts.topP) cumulative += probs[order[keep++]]
    for (let r = Math.max(keep, 1); r < V; r++) probs[order[r]] = 0
    // #endregion
    let sum = 0
    for (let i = 0; i < V; i++) sum += probs[i]
    for (let i = 0; i < V; i++) probs[i] /= sum
  }
  return probs
}

/** Draw the next token id. */
// #region sample-next
export function sampleNext(logits: ArrayLike<number>, opts: SamplingOptions, random: Rng): number {
  const probs = nextTokenDistribution(logits, opts)
  return random.categorical(probs)
}
// #endregion
