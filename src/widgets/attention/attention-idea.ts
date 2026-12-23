import { dot, rng, softmaxVec } from "@/engine"

/*
 * The arithmetic of attention/attention-idea, in one place: both experiments, the lesson's test and the film.
 * Attention here has no query, key or value matrices (that is the next lesson): the score of position j for the
 * asking position is the dot product of the two vectors, softmax turns the scores into weights, the output is the
 * weighted average of the vectors.
 */

export interface Attend {
  /** dot products times `gain` */
  scores: number[]
  /** softmax of the scores */
  weights: number[]
  /** Σ_j weights_j · x_j */
  out: number[]
}

export function mix(weights: number[], xs: number[][]): number[] {
  const out = xs[0].map(() => 0)
  weights.forEach((w, j) => xs[j].forEach((v, i) => (out[i] += w * v)))
  return out
}

export function attend(query: number[], xs: number[][], gain = 1): Attend {
  const scores = xs.map((x) => gain * dot(query, x))
  const weights = softmaxVec(scores)
  return { scores, weights, out: mix(weights, xs) }
}

// ── the first experiment: 「问甲：所有甲的数字平均是多少」 ─────────────────────

export const CLASSES = ["甲", "乙", "丙"] as const
/** The class part of a vector is 2 in the item's own slot, 0 elsewhere. */
export const CLASS_SIZE = 2
export const ITEMS = 5

export interface Item {
  cls: number
  num: number
}

export interface Round {
  seed: number
  /** the class asked about */
  ask: number
  items: Item[]
}

const classPart = (cls: number) => CLASSES.map((_, i) => (i === cls ? CLASS_SIZE : 0))
/** An item's vector: three numbers for its class, one for its number. */
export const itemVector = (it: Item) => [...classPart(it.cls), it.num]
/** The asking position's vector: the class it asks about, nothing in the number's place. */
export const askVector = (cls: number) => [...classPart(cls), 0]

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export const matches = (r: Round) => r.items.flatMap((it, j) => (it.cls === r.ask ? [j] : []))

export const targetOf = (r: Round) => mean(matches(r).map((j) => r.items[j].num))

/**
 * A round that can tell good allocations from bad ones: two or three items are of the asked class, their numbers
 * are at least 3 apart, none of them alone is within 1 of the answer, and the average of all five is at least 1.2
 * off the answer.
 */
export function makeRound(seed: number): Round {
  const r = rng(seed * 7919 + 17)
  for (;;) {
    const ask = r.int(CLASSES.length)
    const items = Array.from({ length: ITEMS }, () => ({ cls: r.int(CLASSES.length), num: 1 + r.int(9) }))
    const round = { seed, ask, items }
    const nums = matches(round).map((j) => items[j].num)
    if (nums.length < 2 || nums.length > 3) continue
    const target = mean(nums)
    if (Math.max(...nums) - Math.min(...nums) < 3) continue
    if (nums.some((n) => Math.abs(n - target) < 1)) continue
    if (Math.abs(mean(items.map((it) => it.num)) - target) < 1.2) continue
    return round
  }
}

/** The number a set of weights gives: the number slot of the weighted average. */
export const answerOf = (r: Round, weights: number[]) => mix(weights, r.items.map(itemVector))[CLASSES.length]

export function solveRound(r: Round) {
  const a = attend(askVector(r.ask), r.items.map(itemVector))
  const target = targetOf(r)
  const answer = a.out[CLASSES.length]
  const onlyOne = matches(r).reduce((best, j) => (Math.abs(r.items[j].num - target) < Math.abs(r.items[best].num - target) ? j : best), matches(r)[0])
  const even = mean(r.items.map((it) => it.num))
  return {
    ...a,
    target,
    answer,
    error: Math.abs(answer - target),
    /** all on the best single item */
    onlyOne: { item: onlyOne, answer: r.items[onlyOne].num, error: Math.abs(r.items[onlyOne].num - target) },
    /** the same weight on all five */
    even: { answer: even, error: Math.abs(even - target) },
  }
}

// ── the second experiment: the weights go with the content, not the place ──

export const SENTENCE = Array.from("床前看月光疑是地上霜")
/** The dot products of unit vectors lie in −1…1; times 4 the softmax shows a difference. A chosen number. */
export const GAIN = 4

/** The sinusoidal position vector of Vaswani et al. (§3.5), cut to length 1 so it is as long as a character vector. */
export function positionVector(pos: number, dim: number): number[] {
  const pe = Array.from({ length: dim }, (_, i) => {
    const angle = pos / 10000 ** ((2 * Math.floor(i / 2)) / dim)
    return i % 2 === 0 ? Math.sin(angle) : Math.cos(angle)
  })
  const n = Math.hypot(...pe)
  return pe.map((v) => v / n)
}

/**
 * The characters in the order given (`order[p]` is the character at place p), the character `asker` asking.
 * `vectors[c]` is character c's vector. With `positions`, each place adds its position vector first.
 */
export function attendSentence(vectors: number[][], order: number[], asker: number, positions: boolean): Attend {
  const xs = order.map((c, p) => (positions ? vectors[c].map((v, i) => v + positionVector(p, vectors[c].length)[i]) : vectors[c]))
  return attend(xs[order.indexOf(asker)], xs, GAIN)
}
