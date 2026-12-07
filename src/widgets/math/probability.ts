import { rng } from "@/engine"
import { CORPUS, MING_NEXT, NEIGHBOURS } from "./probability-corpus"
import { CHOSEN, type Chosen } from "./probability-count"

/*
 * The arithmetic of math/probability, in one place: both experiments, the numbers the lesson text quotes and the
 * film call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * The data are counts from the course's poem corpus (probability-count.ts, generated into probability-corpus.ts):
 *   - a distribution: what sits right after (or before) a character in one line of a 五言绝句, each neighbour's
 *     count divided by the total, so they add up to 1;
 *   - sampling: draws from that distribution with the engine's seeded rng (Rng.categorical, the call the course's
 *     GPT samples its next character with), the same stream on every machine;
 *   - likelihood: a model with one knob q, the probability it gives 「月」 after 「明」 (and 1 − q to anything
 *     else), scored on the first n 「明」 of the corpus: q^k (1 − q)^(n − k), k of them being 「月」.
 */

export { CHOSEN, CORPUS, MING_NEXT }
export type { Chosen }

export type Dir = "next" | "prev"

export interface Entry {
  /** The neighbouring character. */
  c: string
  /** How many times it sits there. */
  n: number
  /** n ÷ the total: its probability, as counted. */
  p: number
}

export interface Dist {
  char: Chosen
  dir: Dir
  /** Every place the character has a neighbour on that side. */
  total: number
  /** All the neighbours, most frequent first. */
  entries: Entry[]
}

const dists = new Map<string, Dist>()

/** What sits right after (`next`) or right before (`prev`) `char` in one line, as counted in the corpus. */
export function distribution(char: Chosen, dir: Dir): Dist {
  const key = char + dir
  const hit = dists.get(key)
  if (hit) return hit
  const side = NEIGHBOURS[char][dir]
  const chars = [...side.chars]
  const total = side.counts.reduce((s, n) => s + n, 0)
  const d: Dist = { char, dir, total, entries: chars.map((c, i) => ({ c, n: side.counts[i], p: side.counts[i] / total })) }
  dists.set(key, d)
  return d
}

/** How many neighbours the experiment draws as bars; the rest are lumped into one 「其他」 bar. */
export const TOP = 8

export interface Shown {
  top: Entry[]
  /** Everything past the first TOP: how many places, its probability, how many different characters. */
  other: { n: number; p: number; kinds: number }
}

export function shown(d: Dist, k = TOP): Shown {
  const top = d.entries.slice(0, k)
  const rest = d.entries.slice(k)
  const n = rest.reduce((s, e) => s + e.n, 0)
  return { top, other: { n, p: n / d.total, kinds: rest.length } }
}

/** The probability of one neighbour (0 when it never occurs there). */
export function probOf(char: Chosen, dir: Dir, c: string): number {
  return distribution(char, dir).entries.find((e) => e.c === c)?.p ?? 0
}

/** The count of one neighbour. */
export function countOf(char: Chosen, dir: Dir, c: string): number {
  return distribution(char, dir).entries.find((e) => e.c === c)?.n ?? 0
}

/** Without looking at the character before: the share of all the corpus's pairs whose second character is 「月」. */
export const YUE_ANY = { n: distribution("月", "prev").total, total: CORPUS.pairs, p: distribution("月", "prev").total / CORPUS.pairs }

// ── sampling ────────────────────────────────────────────────────────────────
/** The most draws the experiment makes, and the stream they come from. */
export const DRAW_MAX = 2000
const SEED = 20261208

const streams = new Map<string, Int32Array>()
const seedOf = (char: Chosen, dir: Dir) => SEED + 2 * CHOSEN.indexOf(char) + (dir === "prev" ? 1 : 0)

/** DRAW_MAX draws from the distribution (indices into its entries), seeded per character and side. */
export function drawStream(char: Chosen, dir: Dir): Int32Array {
  const key = char + dir
  const hit = streams.get(key)
  if (hit) return hit
  const d = distribution(char, dir)
  const r = rng(seedOf(char, dir))
  const weights = d.entries.map((e) => e.n)
  const s = Int32Array.from({ length: DRAW_MAX }, () => r.categorical(weights))
  streams.set(key, s)
  return s
}

/**
 * Where each of the first `n` draws landed, as a share of the way along the distribution laid end to end (entries
 * in order, 0 to 1). Rng.categorical takes exactly one uniform number per draw and picks the entry whose stretch it
 * falls in, so these are the very numbers behind drawStream; the film drops its pointer here.
 */
export function drawPositions(char: Chosen, dir: Dir, n: number): number[] {
  const r = rng(seedOf(char, dir))
  return Array.from({ length: Math.max(0, Math.min(DRAW_MAX, Math.round(n))) }, () => r.next())
}

/** Which entry a position (0 to 1 along the distribution laid end to end) falls in. */
export function entryAt(char: Chosen, dir: Dir, u: number): number {
  const d = distribution(char, dir)
  let x = u * d.total
  for (let i = 0; i < d.entries.length; i++) {
    x -= d.entries[i].n
    if (x < 0) return i
  }
  return d.entries.length - 1
}

/** How often each entry came out in the first `n` draws (n is clamped to 0…DRAW_MAX and rounded). */
export function drawCounts(char: Chosen, dir: Dir, n: number): number[] {
  const m = Math.max(0, Math.min(DRAW_MAX, Math.round(n)))
  const s = drawStream(char, dir)
  const out = new Array<number>(distribution(char, dir).entries.length).fill(0)
  for (let i = 0; i < m; i++) out[s[i]]++
  return out
}

/** The draws in `shown` form: the share of the first `n` that came out as each of the top characters, and as the rest. */
export function drawnShares(char: Chosen, dir: Dir, n: number, k = TOP): { top: number[]; other: number } {
  const counts = drawCounts(char, dir, n)
  const m = Math.max(0, Math.min(DRAW_MAX, Math.round(n)))
  if (m === 0) return { top: new Array(Math.min(k, counts.length)).fill(0), other: 0 }
  return { top: counts.slice(0, k).map((c) => c / m), other: counts.slice(k).reduce((s, c) => s + c, 0) / m }
}

/** The chance a draw of `n` from probabilities `ps` comes out with exactly `ks` of each (the multinomial). For the quiz. */
export function multinomial(ks: number[], ps: number[]): number {
  const n = ks.reduce((s, k) => s + k, 0)
  let logp = lgammaInt(n + 1)
  ks.forEach((k, i) => (logp += k * Math.log(ps[i]) - lgammaInt(k + 1)))
  return Math.exp(logp)
}
/** ln((m − 1)!) for whole m ≥ 1. */
function lgammaInt(m: number) {
  let s = 0
  for (let i = 2; i < m; i++) s += Math.log(i)
  return s
}

// ── likelihood ──────────────────────────────────────────────────────────────
/** The character the one-knob model asks about. */
export const HIT = "月"
/** How many 「明」 (that have a character after them) the corpus has. */
export const MING_N = MING_NEXT.length

/** The first n characters after 「明」, as an array. */
export const observed = (n: number): string[] => [...MING_NEXT].slice(0, clampN(n))
export const clampN = (n: number) => Math.max(1, Math.min(MING_N, Math.round(n)))
/** How many of the first n are 「月」. */
export const hits = (n: number) => observed(n).filter((c) => c === HIT).length

/** The probability the model gives one observation: q if it is 「月」, 1 − q if not. */
export const factor = (q: number, c: string) => (c === HIT ? q : 1 - q)

/** log10 of q^k (1 − q)^(n − k); −Infinity when a factor is 0 (0^0 counts as 1). */
export function log10Likelihood(q: number, n: number): number {
  const N = clampN(n)
  const k = hits(N)
  const a = k === 0 ? 0 : k * Math.log10(q)
  const b = N - k === 0 ? 0 : (N - k) * Math.log10(1 - q)
  return a + b
}

/** The likelihood: the first n observations' probabilities under the model, multiplied. */
export const likelihood = (q: number, n: number) => 10 ** log10Likelihood(q, n)

/** Where the likelihood peaks for the first n, and how high: the counted share k/n. */
export function best(n: number): { q: number; k: number; n: number; L: number; log10: number } {
  const N = clampN(n)
  const k = hits(N)
  const q = k / N
  return { q, k, n: N, L: likelihood(q, N), log10: log10Likelihood(q, N) }
}

/** The knob on a fine grid where the likelihood is highest (for the tests: it is the counted share). */
export function gridArgmax(n: number, steps = 10000): number {
  let bq = 0
  let bl = -Infinity
  for (let i = 0; i <= steps; i++) {
    const q = i / steps
    const l = log10Likelihood(q, n)
    if (l > bl) {
      bl = l
      bq = q
    }
  }
  return bq
}

// ── the numbers the film and the text use ────────────────────────────────────
/** The likelihood example: the first 20 「明」, six of them 「月」. */
export const FILM_N = 20
/** The knob the film starts the likelihood at. */
export const FILM_Q0 = 0.5
/** The prediction's bigger batch: the first 100, still three in ten. */
export const PREDICT_N = 100
/** The small batch the text's 「哪里会错」 quotes: the first 10, only one of them 「月」. */
export const FEW_N = 10

// ── formatting: one set for the experiments, the text and the film ───────────
const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }
export const sup = (n: number) => String(n).replace(/[-0-9]/g, (d) => SUP[d])

/** A probability: two decimals; under 0.01, three; 0 and 1 as they are. */
export function prob(p: number): string {
  if (p === 0) return "0"
  if (p === 1) return "1"
  return p < 0.01 ? p.toFixed(3) : p.toFixed(2)
}

/** A knob position on the slider: two decimals. */
export const knob = (q: number) => q.toFixed(2)

/**
 * A likelihood: 0 as 0; down to 0.001 as a decimal with two significant figures (0.039); smaller in scientific
 * form, a × 10⁻ᵇ with two significant figures (4.9 × 10⁻⁶). Works from the log, so it never underflows.
 */
export function sci(log10: number): string {
  if (log10 === -Infinity) return "0"
  if (log10 >= -3) {
    const v = 10 ** log10
    if (v >= 0.9995) return "1"
    return Number(v.toPrecision(2)).toString()
  }
  let e = Math.floor(log10)
  let m = 10 ** (log10 - e)
  if (Number(m.toFixed(1)) >= 10) {
    m /= 10
    e += 1
  }
  return `${m.toFixed(1)} × 10${sup(e)}`
}

/** A count ratio as typed: 56 ÷ 195. */
export const ratio = (k: number, n: number) => `${k} ÷ ${n}`
