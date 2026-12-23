/*
 * interpretability/sae: a sparse autoencoder on the residual stream after block 1 of the poem model
 * (scripts/data/interpretability/sae-train.py → public/data/interpretability/sae/sae.json). The page runs its
 * encoder on the model's own activations; nothing about which feature fires where is stored.
 */
import { rng } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"
import { idsOf, residuals, splitPoems } from "./interp-activations.ts"

export const SAE_URL = "/data/interpretability/sae/sae.json"

export interface Sae {
  features: number
  mean: number[]
  scale: number
  enc: number[]
  bias: number[]
  dec: number[]
  center: number[]
  heldOut: { unexplained: number; active: number }
  alive: number
  foundAgain: number
}

/** The activation of one feature at one position (x: the 64 numbers there). */
export function activation(sae: Sae, f: number, x: ArrayLike<number>): number {
  let a = sae.bias[f]
  for (let j = 0; j < 64; j++) a += ((x[j] - sae.mean[j]) / sae.scale - sae.center[j]) * sae.enc[f * 64 + j]
  return Math.max(0, a)
}

export interface Spot {
  poem: number
  /** token position: 0 is the newline before the poem, 1…24 its characters */
  t: number
  a: number
}

const cache = new WeakMap<PlayModel, Map<number, Float32Array>>()
/** The 64 numbers after block 1 at every position of a poem, computed once per page. */
function layer1(play: PlayModel, poem: number): Float32Array {
  let m = cache.get(play)
  if (!m) cache.set(play, (m = new Map()))
  let x = m.get(poem)
  if (!x) m.set(poem, (x = residuals(play, idsOf(play, play.corpus.poems[poem][2]))[1]))
  return x
}

/** Every poem the lab looks at; the page computes them a few at a time before the first round. */
export const labPoems = (play: PlayModel): number[] => [...splitPoems(play).train.slice(0, EXAMPLE_POEMS), ...splitPoems(play).held]
export function warm(play: PlayModel, poems: readonly number[]): void {
  for (const p of poems) layer1(play, p)
}

export function spots(play: PlayModel, sae: Sae, f: number, poems: readonly number[]): Spot[] {
  const out: Spot[] = []
  for (const poem of poems) {
    const x = layer1(play, poem)
    for (let t = 0; t < 25; t++) out.push({ poem, t, a: activation(sae, f, x.subarray(t * 64, (t + 1) * 64)) })
  }
  return out
}

/** The text up to a spot (at most `back` characters before it) and the character at it; 「开头」 for the newline. */
export function around(play: PlayModel, s: Spot, back = 6): { before: string; at: string } {
  const chars = ["开头", ...Array.from(play.corpus.poems[s.poem][2])]
  return { before: chars.slice(Math.max(1, s.t - back), s.t).join(""), at: chars[s.t] }
}

export interface Round {
  f: number
  options: string[]
  /** what we would call it, and how sure we are */
  guess: string
}

export const ROUNDS: Round[] = [
  { f: 1, options: ["句号", "带水的字", "动词", "看不出稳定的共同点"], guess: "我们的叫法：句号。6 个例子和留出的诗都对得上。" },
  { f: 34, options: ["表示方向或地方的字", "颜色字", "句子的第 1 个字", "看不出稳定的共同点"], guess: "我们的叫法：和方向、地方有关的字。但它也在别的字上亮，这个名字只盖住一部分。" },
  { f: 92, options: ["数目字", "「黄金」的金一类", "标点", "看不出稳定的共同点"], guess: "例子里大多是「黄金」的金。到了留出的诗上，它还在别的字上亮，强度低一些。" },
  { f: 5, options: ["送别时做的事", "带水的字", "句子末尾的字", "看不出稳定的共同点"], guess: "我们起不出一个盖得住的名字。" },
]

/** Training poems searched for a feature's strongest examples. */
export const EXAMPLE_POEMS = 600
export const EXAMPLES = 6
export const QUIZ_EACH = 3

/** The strongest activation in each poem, best first. */
export function examples(play: PlayModel, sae: Sae, f: number): Spot[] {
  const best = new Map<number, Spot>()
  for (const s of spots(play, sae, f, splitPoems(play).train.slice(0, EXAMPLE_POEMS))) if (s.a > (best.get(s.poem)?.a ?? 0)) best.set(s.poem, s)
  return [...best.values()].sort((a, b) => b.a - a.a).slice(0, EXAMPLES)
}

/**
 * Six places in held-out poems: three where the feature is clearly on (at least a fifth of its strongest example),
 * three where it is off, taken from the same place in the line as the lit ones so position alone does not tell.
 */
export function quiz(play: PlayModel, sae: Sae, f: number, seed = 4): Spot[] {
  const top = examples(play, sae, f)[0].a
  const all = spots(play, sae, f, splitPoems(play).held)
  const r = rng(seed + f)
  const lit = r.shuffle(all.filter((s) => s.a >= top / 5)).slice(0, QUIZ_EACH)
  const off = lit.map((s) => r.choice(all.filter((o) => o.a === 0 && o.t % 6 === s.t % 6 && o.poem !== s.poem)))
  return r.shuffle([...lit, ...off])
}

/** What the film shows: a feature that is not one of the four the reader names (so the film gives no round away). */
export const FILM_FEATURE = 80

export function filmExamples(play: PlayModel, sae: Sae) {
  return examples(play, sae, FILM_FEATURE).slice(0, 4).map((s) => ({ ...around(play, s, 4), a: Math.round(s.a * 10) / 10 }))
}
