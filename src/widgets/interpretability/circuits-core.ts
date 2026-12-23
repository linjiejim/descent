/*
 * interpretability/circuits: a 2-block, 4-heads GPT trained only to continue strings in which eight different
 * characters come back a second time (scripts/data/interpretability/circuits-train.py). The forward
 * pass here runs the engine's ops in the order blockForward runs them, with two extra handles per attention head:
 * leave it out, or put in what it gave on another input.
 */
import { add, causalSelfAttention, embedding, gelu, layerNorm, linear, loadWeights, noGrad, rng, softmaxVec, tensor, type CharTokenizer, type GPT, type Tensor } from "../../engine/index.ts"

export const WEIGHTS_URL = "/data/interpretability/circuits/induction.bin"
export const HALF = 8
export const N_HEAD = 4
export const HEADS = Array.from({ length: 2 * N_HEAD }, (_, i) => i)
export const headName = (h: number) => `${Math.floor(h / N_HEAD) + 1}.${(h % N_HEAD) + 1}`

export interface Tiny {
  model: GPT
  tok: CharTokenizer
}

export function makeTiny(buf: ArrayBuffer): Tiny {
  const { model, tokenizer } = loadWeights(buf)
  return { model, tok: tokenizer! }
}

export interface Run {
  T: number
  /** what each head handed on, [T × headSize] */
  headOut: Float32Array[]
  /** each head's attention weights, [T × T] */
  att: Float32Array[]
  /** [T × V] probabilities */
  probs: number[][]
}

export interface Handles {
  off?: ReadonlySet<number>
  /** head → output to use instead of its own, from another run of the same length */
  patch?: ReadonlyMap<number, Float32Array>
}

export function run(tiny: Tiny, ids: readonly number[], h: Handles = {}): Run {
  const { model } = tiny
  const T = ids.length
  const C = model.config.nEmbd
  const hs = C / N_HEAD
  const headOut: Float32Array[] = []
  const att: Float32Array[] = []
  return noGrad(() => {
    let x: Tensor = add(embedding(model.wte, ids), embedding(model.wpe, Int32Array.from({ length: T }, (_, i) => i)))
    model.blocks.forEach((blk, l) => {
      const attn = causalSelfAttention(linear(layerNorm(x, blk.ln1w, blk.ln1b), blk.attnW, blk.attnB), 1, T, N_HEAD)
      const y = new Float32Array(attn.y.data)
      for (let head = 0; head < N_HEAD; head++) {
        const id = l * N_HEAD + head
        headOut[id] = new Float32Array(T * hs)
        att[id] = attn.att.slice(head * T * T, (head + 1) * T * T)
        const given = h.patch?.get(id)
        for (let t = 0; t < T; t++)
          for (let i = 0; i < hs; i++) {
            const at = t * C + head * hs + i
            if (h.off?.has(id)) y[at] = 0
            else if (given) y[at] = given[t * hs + i]
            headOut[id][t * hs + i] = y[at]
          }
      }
      const mid = add(x, linear(tensor(y, [T, C]), blk.projW, blk.projB))
      x = add(mid, linear(gelu(linear(layerNorm(mid, blk.ln2w, blk.ln2b), blk.fcW, blk.fcB)), blk.fcProjW, blk.fcProjB))
    })
    const logits = linear(layerNorm(x, model.lnfW, model.lnfB), model.wte, null).data
    const V = model.config.vocabSize
    return { T, headOut, att, probs: Array.from({ length: T }, (_, t) => softmaxVec(Array.from(logits.subarray(t * V, (t + 1) * V)))) }
  })
}

export interface TestString {
  ids: number[]
  /** positions t whose next character can be read off the first copy */
  copy: number[]
}

/** `n` test strings, built the way circuits-train.py builds them. */
export function testStrings(tiny: Tiny, n: number, seed = 9): TestString[] {
  const r = rng(seed)
  const all = Array.from({ length: tiny.model.config.vocabSize }, (_, i) => i)
  const T = tiny.model.config.blockSize
  return Array.from({ length: n }, () => {
    const k = 4 + r.int(5)
    const gap = r.int(4)
    const chars = r.shuffle([...all])
    const first = chars.slice(0, k)
    const ids = [...first, ...chars.slice(k, k + gap), ...first, ...chars.slice(k + gap)].slice(0, T)
    const copy: number[] = []
    for (let t = k + gap; t < Math.min(T - 1, 2 * k + gap - 1); t++) copy.push(t)
    return { ids, copy }
  })
}

/** Mean probability of the right next character at the positions where copying can work. */
export function copyScore(tiny: Tiny, strings: readonly TestString[], off: ReadonlySet<number> = new Set()): number {
  let sum = 0
  let n = 0
  for (const s of strings) {
    const { probs } = run(tiny, s.ids.slice(0, -1), { off })
    for (const t of s.copy) {
      sum += probs[t][s.ids[t + 1]]
      n++
    }
  }
  return sum / n
}

/** The pair of prompts for patching: 甲乙…辛甲 (answer 乙), and the same with the first 甲 swapped for another character. */
export function patchPrompts(tiny: Tiny, chars = "甲乙丙丁戊己", other = "癸") {
  const id = (s: string) => tiny.tok.encode(s)
  const clean = id(chars + chars[0])
  const broken = [id(other)[0], ...clean.slice(1)]
  return { clean, broken, answer: clean[1], chars, other }
}

/** Probability of the answer at the last position. */
export const answerProb = (r: Run, answer: number) => r.probs[r.T - 1][answer]

export function patched(tiny: Tiny, head: number, ...others: number[]): number {
  const p = patchPrompts(tiny)
  const from = run(tiny, p.clean)
  return answerProb(run(tiny, p.broken, { patch: new Map([head, ...others].map((h) => [h, from.headOut[h]] as const)) }), p.answer)
}
