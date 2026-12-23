/*
 * attention/heads-mask: one forward pass of the course's GPT that can do two things the engine cannot:
 * switch single attention heads off, and run without the causal mask. Everything but the attention itself is the
 * engine's own op, in the order blockForward runs them; with nothing off and the mask on this is model.forward
 * (heads-mask.test.tsx holds it to that, number for number).
 *
 * "Switching a head off" means: the head's slice of the concatenated output (the columns it fills, before the
 * output projection) is set to 0. Nothing is retrained.
 */
import { add, embedding, gelu, layerNorm, linear, noGrad, softmaxRow, tensor, type GPT, type Tensor } from "../../engine/index.ts"

/** `${layer}:${head}`, both counted from 0. */
export type HeadKey = `${number}:${number}`
export const headKey = (l: number, h: number): HeadKey => `${l}:${h}`
export const headName = (key: HeadKey) => {
  const [l, h] = key.split(":").map(Number)
  return `第 ${l + 1} 层第 ${h + 1} 个头`
}
export const allHeads = (model: GPT): HeadKey[] => model.blocks.flatMap((_, l) => Array.from({ length: model.config.nHead }, (_, h) => headKey(l, h)))

export interface RunOptions {
  /** false: every position may read every position (the mistake of the case) */
  causal?: boolean
  off?: ReadonlySet<HeadKey>
}

export interface Run {
  T: number
  /** [T, vocabSize] */
  logits: Float32Array
  /** one [nHead, T, T] per layer: weights after softmax */
  att: Float32Array[]
}

/** Multi-head attention on a fused qkv [T, 3C], the split of causalSelfAttention, with or without the mask. */
function attend(qkv: Float32Array, T: number, nHead: number, causal: boolean): { y: Float32Array; att: Float32Array } {
  const C = qkv.length / T / 3
  const hs = C / nHead
  const scale = 1 / Math.sqrt(hs)
  const att = new Float32Array(nHead * T * T)
  const y = new Float32Array(T * C)
  const score = new Float32Array(T)
  for (let h = 0; h < nHead; h++) {
    for (let t = 0; t < T; t++) {
      const n = causal ? t + 1 : T // the causal mask: position t reads 0…t only
      const q = t * 3 * C + h * hs
      for (let s = 0; s < n; s++) {
        const k = s * 3 * C + C + h * hs
        let dot = 0
        for (let i = 0; i < hs; i++) dot += qkv[q + i] * qkv[k + i]
        score[s] = dot * scale
      }
      const w = new Float32Array(n)
      softmaxRow(score, w, 0, n)
      for (let s = 0; s < n; s++) {
        att[(h * T + t) * T + s] = w[s]
        const v = s * 3 * C + 2 * C + h * hs
        for (let i = 0; i < hs; i++) y[t * C + h * hs + i] += w[s] * qkv[v + i]
      }
    }
  }
  return { y, att }
}

export function run(model: GPT, ids: readonly number[], { causal = true, off }: RunOptions = {}): Run {
  const T = ids.length
  const { nHead, nEmbd: C } = model.config
  const hs = C / nHead
  return noGrad(() => {
    let x: Tensor = add(embedding(model.wte, ids), embedding(model.wpe, Int32Array.from({ length: T }, (_, i) => i)))
    const atts: Float32Array[] = []
    model.blocks.forEach((blk, l) => {
      const qkv = linear(layerNorm(x, blk.ln1w, blk.ln1b), blk.attnW, blk.attnB)
      const { y, att } = attend(qkv.data, T, nHead, causal)
      atts.push(att)
      for (let h = 0; h < nHead; h++) if (off?.has(headKey(l, h))) for (let t = 0; t < T; t++) y.fill(0, t * C + h * hs, t * C + (h + 1) * hs)
      const mid = add(x, linear(tensor(y, [T, C]), blk.projW, blk.projB))
      x = add(mid, linear(gelu(linear(layerNorm(mid, blk.ln2w, blk.ln2b), blk.fcW, blk.fcB)), blk.fcProjW, blk.fcProjB))
    })
    return { T, logits: linear(layerNorm(x, model.lnfW, model.lnfB), model.wte, null).data, att: atts }
  })
}

/** Position t's weights in head h of one layer's [nHead, T, T]. */
export const weightsRow = (att: Float32Array, h: number, t: number, T: number): number[] => Array.from(att.subarray((h * T + t) * T, (h * T + t + 1) * T))

/** Probabilities of the character after position t. */
export function probsAt(r: Run, t: number): Float32Array {
  const V = r.logits.length / r.T
  const p = new Float32Array(V)
  softmaxRow(r.logits.subarray(t * V, (t + 1) * V), p)
  return p
}

export function top(probs: ArrayLike<number>, k: number): { id: number; p: number }[] {
  return Array.from({ length: probs.length }, (_, id) => ({ id, p: probs[id] }))
    .sort((a, b) => b.p - a.p || a.id - b.id)
    .slice(0, k)
}

/** Summed cross-entropy (nats) of predicting targets[t] at every position t. */
export function lossSum(r: Run, targets: readonly number[]): number {
  let sum = 0
  for (let t = 0; t < r.T; t++) sum -= Math.log(Math.max(probsAt(r, t)[targets[t]], 1e-30))
  return sum
}

/** The most likely character, again and again, until `stop` or `max` new ones. */
export function continueGreedy(model: GPT, prompt: readonly number[], stop: number, max: number, opts: RunOptions = {}): number[] {
  const ids = [...prompt]
  const out: number[] = []
  while (out.length < max && ids.length <= model.config.blockSize) {
    const r = run(model, ids, opts)
    const next = top(probsAt(r, ids.length - 1), 1)[0].id
    if (next === stop) break
    ids.push(next)
    out.push(next)
  }
  return out
}
