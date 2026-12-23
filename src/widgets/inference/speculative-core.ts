/*
 * inference/speculative: speculative sampling as in Leviathan, Kalman and Matias (2022), Algorithm 1, with the model
 * of 「先玩五分钟」 as the large model and two drafters on the same vocabulary. The widgets, the film, the numbers
 * script and the tests all call these functions. No DOM: it also runs in Node.
 *
 * One round: the drafter guesses k characters one after another (x_i drawn from q_i); the large model runs once over
 * the context plus the guesses and gives p_1 … p_{k+1}; guess i is kept with probability min(1, p_i(x_i)/q_i(x_i)).
 * At the first refusal a character is drawn from max(0, p − q), renormalized, and the round ends. If all k are kept,
 * one more is drawn from p_{k+1}.
 */
import { rng, type Rng } from "../../engine/rng.ts"
import { nextTokenDistribution } from "../../engine/sampling.ts"
import { noGrad } from "../../engine/tensor.ts"
import type { GPT } from "../../engine/gpt.ts"
import type { PlayModel } from "../start/play-model.ts"

export type DrafterId = "table" | "gpt"
export type Rule = "paper" | "fromP" | "keepAll"
export const RULES: Rule[] = ["paper", "fromP", "keepAll"]
export const MAX_DRAFT = 5
/** A poem stops at its newline or at this many characters (context limit of both models is 32). */
export const MAX_LEN = 26

/** A drafter gives a distribution of the next character after `ids` (a newline first). */
export type Drafter = (ids: readonly number[]) => Float32Array

/** The share of the unigram distribution mixed into the table, so that a rare previous character still has guesses. */
export const BACKOFF = 0.05

/** Looks only at the previous character: counts from the poems the large model trained on. */
export function tableDrafter(play: PlayModel): Drafter {
  const V = play.tok.vocabSize
  const order = rng(1).shuffle(play.corpus.poems.map((_, i) => i))
  const uni = new Float32Array(V)
  const next = new Map<number, Map<number, number>>()
  for (const i of order.slice(0, order.length - 366)) {
    let prev = play.nl
    for (const id of [...play.tok.encode(play.corpus.poems[i][2]), play.nl]) {
      let m = next.get(prev)
      if (!m) next.set(prev, (m = new Map()))
      m.set(id, (m.get(id) ?? 0) + 1)
      uni[id]++
      prev = id
    }
  }
  const total = uni.reduce((a, b) => a + b, 0)
  for (let j = 0; j < V; j++) uni[j] /= total
  const cache = new Map<number, Float32Array>()
  return (ids) => {
    const prev = ids[ids.length - 1]
    let q = cache.get(prev)
    if (!q) {
      const m = next.get(prev)
      if (!m) q = uni
      else {
        const n = [...m.values()].reduce((a, b) => a + b, 0)
        q = uni.map((u) => u * BACKOFF)
        for (const [id, c] of m) q[id] += ((1 - BACKOFF) * c) / n
      }
      cache.set(prev, q)
    }
    return q
  }
}

export const gptDrafter =
  (model: GPT): Drafter =>
  (ids) =>
    model.nextTokenProbs(ids.slice(-model.config.blockSize), {})

/** One run of the large model over `ids`: the distributions after the last `n` positions. */
export function targetProbs(model: GPT, ids: readonly number[], n: number): Float32Array[] {
  const T = ids.length
  const logits = noGrad(() => model.forward(ids, 1, T).logits.data)
  const V = model.config.vocabSize
  return Array.from({ length: n }, (_, i) => {
    const row = T - n + i
    return nextTokenDistribution(logits.subarray(row * V, (row + 1) * V), {})
  })
}

/** max(0, p − q), renormalized: what is left of p after the accepted part. */
export function residual(p: Float32Array, q: Float32Array): Float32Array {
  const r = new Float32Array(p.length)
  let sum = 0
  for (let i = 0; i < p.length; i++) {
    r[i] = Math.max(0, p[i] - q[i])
    sum += r[i]
  }
  // q never exceeds p anywhere only when p = q, and then nothing is ever refused
  if (sum <= 0) return p.slice()
  for (let i = 0; i < p.length; i++) r[i] /= sum
  return r
}

export interface Guess {
  id: number
  p: number
  q: number
  /** the number drawn to decide: kept if u · q < p */
  u: number
  kept: boolean
}

export interface Round {
  guesses: Guess[]
  /** guesses the large model never had to look at, after a refusal */
  dropped: number[]
  /** the character the large model supplies: a replacement after a refusal, or a bonus one */
  extra: { id: number; from: "refused" | "bonus" } | null
  /** what the round adds to the text */
  out: number[]
}

export const percent = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`
/** Only a proposed token reaches this decision, so q > 0. */
export const keepChance = ({ p, q }: Pick<Guess, "p" | "q">) => Math.min(1, p / q)

export const accepts = (u: number, p: number, q: number): boolean => u * q < p

export function round(model: GPT, drafter: Drafter, ids: readonly number[], k: number, random: Rng, rule: Rule = "paper"): Round {
  const xs: number[] = []
  const qs: Float32Array[] = []
  for (let i = 0; i < k; i++) {
    const q = drafter([...ids, ...xs])
    qs.push(q)
    xs.push(random.categorical(q))
  }
  const ps = targetProbs(model, [...ids, ...xs], k + 1)
  const guesses: Guess[] = []
  let extra: Round["extra"] = null
  for (let i = 0; i < k; i++) {
    const id = xs[i]
    const u = random.next()
    const g = { id, p: ps[i][id], q: qs[i][id], u, kept: rule === "keepAll" || accepts(u, ps[i][id], qs[i][id]) }
    guesses.push(g)
    if (!g.kept) {
      extra = { id: random.categorical(rule === "paper" ? residual(ps[i], qs[i]) : ps[i]), from: "refused" }
      break
    }
  }
  if (!extra) extra = { id: random.categorical(ps[k]), from: "bonus" }
  const out = guesses.filter((g) => g.kept).map((g) => g.id)
  out.push(extra.id)
  return { guesses, dropped: xs.slice(guesses.length), extra, out }
}

/** Add a round's characters to the text, stopping at the newline or the length limit. */
export function extend(play: PlayModel, ids: readonly number[], out: readonly number[]): { ids: number[]; done: boolean } {
  const next = [...ids]
  for (const id of out) {
    next.push(id)
    // ids start with the newline, so MAX_LEN characters means MAX_LEN + 1 ids
    if (id === play.nl || next.length > MAX_LEN) return { ids: next, done: true }
  }
  return { ids: next, done: false }
}

/** A refused guess and its replacement share one output position. */
export function writeRound(play: PlayModel, ids: readonly number[], step: Round) {
  const e = extend(play, ids, step.out)
  const added = e.ids.length - ids.length
  const stop = !e.done ? null : e.ids.at(-1) === play.nl ? "已写到换行" : "已达到长度上限"
  return { ...e, added, stop, truncated: added < step.out.length }
}

export interface Tally {
  /** characters written (the closing newline counts) */
  chars: number
  /** runs of the large model: one per round, against one per character when writing one at a time */
  calls: number
  /** Only proposals that reached a decision, before truncating the output. */
  guesses: number
  kept: number
}

/** Write `n` whole poems from `opening` and count. */
export function tally(play: PlayModel, drafter: Drafter, k: number, opening: string, n: number, seed = 1): Tally {
  const root = rng(seed)
  const out = { chars: 0, calls: 0, guesses: 0, kept: 0 }
  for (let p = 0; p < n; p++) {
    const r = root.fork()
    let ids = [play.nl, ...play.tok.encode(opening)]
    const start = ids.length
    for (;;) {
      const step = round(play.model, drafter, ids, k, r)
      out.calls++
      out.guesses += step.guesses.length
      out.kept += step.guesses.filter((g) => g.kept).length
      const e = extend(play, ids, step.out)
      ids = e.ids
      if (e.done) break
    }
    out.chars += ids.length - start
  }
  return out
}

/* ---------- the distribution of one character, by drawing many times ---------- */

/** Draw from a distribution by binary search on its running sum. */
function drawer(p: Float32Array): (u: number) => number {
  const cum = new Float64Array(p.length)
  let s = 0
  for (let i = 0; i < p.length; i++) cum[i] = s += p[i]
  return (u) => {
    const x = u * s
    let lo = 0
    let hi = p.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cum[mid] > x) hi = mid
      else lo = mid + 1
    }
    return lo
  }
}

/** The first character of a round, `n` times: the share of each id. The same rule as `round` with one guess. */
export function firstCharShares(p: Float32Array, q: Float32Array, rule: Rule, n: number, seed: number): Float32Array {
  const r = rng(seed)
  const fromQ = drawer(q)
  const fallback = drawer(rule === "paper" ? residual(p, q) : p)
  const count = new Float32Array(p.length)
  for (let i = 0; i < n; i++) {
    const x = fromQ(r.next())
    const id = rule === "keepAll" || accepts(r.next(), p[x], q[x]) ? x : fallback(r.next())
    count[id]++
  }
  for (let i = 0; i < count.length; i++) count[i] /= n
  return count
}

/** The same distribution worked out on paper: min(p, q) kept, and the rest handed out by the rule. */
export function firstCharExact(p: Float32Array, q: Float32Array, rule: Rule): Float32Array {
  if (rule === "keepAll") return q.slice()
  let keptMass = 0
  for (let i = 0; i < p.length; i++) keptMass += Math.min(p[i], q[i])
  const rest = rule === "paper" ? residual(p, q) : p
  return p.map((pi, i) => Math.min(pi, q[i]) + (1 - keptMass) * rest[i])
}

/** Half the sum of absolute differences: 0 the same distribution, 1 nothing in common. */
export function distance(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  return s / 2
}
