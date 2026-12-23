/*
 * pretraining/in-context: the code-reading task, the trained model, and every number the lesson reads off it.
 * The weights come from scripts/data/pretraining/in-context-train.py; the forward passes run here, in the reader's
 * browser. The widgets, the film and the tests all call these functions. No DOM.
 */
import { noGrad } from "../../engine/tensor.ts"
import { rng } from "../../engine/rng.ts"
import type { GPT } from "../../engine/gpt.ts"
import { unpackModel, type PackedGPT } from "./train-gpt-pack.ts"
import raw from "../../../public/data/pretraining/in-context/model.json"

export const KEYS = ["甲", "乙", "丙", "丁", "戊", "己"]
export const VALUES = ["红", "橙", "黄", "绿", "蓝", "紫"]
/** Most examples a round can show (the model was trained on up to ten pairs: nine examples and a question). */
export const MAX_EXAMPLES = 9

export const FILE = raw as unknown as { seed: number; steps: number; model: PackedGPT }
export const loadModel = (): GPT => unpackModel(FILE.model)

export interface Pair {
  key: number
  value: number
}
export interface Round {
  /** code[key] = value: one to one */
  code: number[]
  examples: Pair[]
  query: number
}

/** A round: a fresh one-to-one code, MAX_EXAMPLES examples with random keys, and a question. */
export function makeRound(seed: number): Round {
  const r = rng(seed)
  const code = r.shuffle([0, 1, 2, 3, 4, 5])
  const examples = Array.from({ length: MAX_EXAMPLES }, () => {
    const key = r.int(6)
    return { key, value: code[key] }
  })
  return { code, examples, query: r.int(6) }
}

/** The token ids of `shown` examples followed by the key asked about. Keys are ids 0…5, values 6…11. */
export const prompt = (examples: readonly Pair[], query: number) => [...examples.flatMap((p) => [p.key, p.value + 6]), query]

/** The probability the model gives each of the six values after `ids` (the other six tokens are left out, then rescaled). */
export function modelProbs(model: GPT, ids: readonly number[]): number[] {
  return noGrad(() => {
    const logits = model.forward(ids, 1, ids.length, { lastOnly: true }).logits.data
    const top = Math.max(...Array.from(logits.slice(6, 12)))
    const e = Array.from(logits.slice(6, 12), (v) => Math.exp(v - top))
    const sum = e.reduce((a, b) => a + b, 0)
    return e.map((v) => v / sum)
  })
}

/** What a perfect reader of the examples knows: the value if the key was shown, else the unused values, evenly. */
export function idealProbs(examples: readonly Pair[], query: number): number[] {
  const seen = examples.find((p) => p.key === query)
  if (seen) return VALUES.map((_, v) => (v === seen.value ? 1 : 0))
  const used = new Set(examples.map((p) => p.value))
  return VALUES.map((_, v) => (used.has(v) ? 0 : 1 / (6 - used.size)))
}

export const argmax = (p: readonly number[]) => p.reduce((best, v, i) => (v > p[best] ? i : best), 0)

export interface Point {
  examples: number
  /** share of rounds the model's first choice is right */
  model: number
  /** what a perfect reader of the examples would get, on average */
  ideal: number
  /** the same two, over only the rounds whose key was not among the examples (NaN when there is none) */
  unseenModel: number
  unseenIdeal: number
  unseen: number
}

/** Right answers by number of examples, over rounds 1…n (the same rounds every time). */
export function curve(model: GPT, n = 100): Point[] {
  const rounds = Array.from({ length: n }, (_, i) => makeRound(1000 + i))
  return Array.from({ length: MAX_EXAMPLES + 1 }, (_, k) => {
    let right = 0
    let ideal = 0
    let unseen = 0
    let ur = 0
    let ui = 0
    for (const r of rounds) {
      const ex = r.examples.slice(0, k)
      const hit = argmax(modelProbs(model, prompt(ex, r.query))) === r.code[r.query] ? 1 : 0
      const best = Math.max(...idealProbs(ex, r.query))
      right += hit
      ideal += best
      if (!ex.some((p) => p.key === r.query)) {
        unseen++
        ur += hit
        ui += best
      }
    }
    return { examples: k, model: right / n, ideal: ideal / n, unseenModel: ur / unseen, unseenIdeal: ui / unseen, unseen }
  })
}

/** A copy of every parameter, to compare after the model has been used. */
export const snapshot = (model: GPT) => model.parameters().map((p) => Float32Array.from(p.data))
export function compare(model: GPT, before: Float32Array[]): { total: number; changed: number } {
  let total = 0
  let changed = 0
  model.parameters().forEach((p, i) => {
    for (let j = 0; j < p.size; j++) {
      total++
      if (p.data[j] !== before[i][j]) changed++
    }
  })
  return { total, changed }
}

export const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : "无")
