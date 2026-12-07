import { rng } from "@/engine"

/*
 * math/statistics: one model, one pool of questions, many exams. Every number the lesson text, its two experiments
 * and its film show is computed here.
 *
 * The pool: questions of one kind, too many to ever set them all (the population). The model's true accuracy on the
 * pool is TRUE_P, 70%: half the pool is easy (it gets 90% of those right), half is hard (50%). An exam draws n
 * questions from the pool at random and counts the right answers. Drawn at random from a pool this large, each
 * question is right with chance TRUE_P, independently of the others, so the count is binomial(n, TRUE_P). "Leaning
 * easy" draws an easy question 65% of the time instead of half: each question is then right with chance
 * 0.65 × 0.9 + 0.35 × 0.5 = 0.76, still independently, so the count is binomial(n, 0.76).
 *
 * Exam i, under any setting, owns one seeded uniform number u_i and takes the u_i-quantile of its count's
 * distribution: an exact draw from that distribution (inverse-CDF sampling). So a thousand exams cost a thousand
 * binary searches, and moving a slider moves every exam smoothly (exam i keeps its place in the crowd) instead of
 * reshuffling them. Within one setting the exams are independent draws, because the u_i are.
 */

/** The model's accuracy over the whole pool: the number an exam tries to estimate. Known only in a simulation. */
export const TRUE_P = 0.7

/** The pool: what share is easy, and the model's chance on an easy and on a hard question. */
export const POOL = { easyShare: 0.5, easyP: 0.9, hardP: 0.5 } as const
/** How often a leaning-easy exam draws an easy question. */
export const LEAN_EASY_SHARE = 0.65

export type Sampling = "random" | "easy"

/** The chance one drawn question is answered right, for a way of drawing. */
export function rightChance(sampling: Sampling): number {
  const share = sampling === "random" ? POOL.easyShare : LEAN_EASY_SHARE
  return share * POOL.easyP + (1 - share) * POOL.hardP
}

/** Questions per exam the first experiment's slider stops at: ×4 steps (25 → 100 → 400 → 1600) and ×10 (10 → 100 → 1000). */
export const N_STEPS = [10, 25, 50, 100, 200, 400, 1000, 1600] as const
/** The second experiment's: from 25 up (with 10 questions the ±1.96 rule is too rough to show anything). */
export const INTERVAL_N_STEPS = N_STEPS.filter((n) => n >= 25)
/** Questions per exam where both experiments (and the film) open. */
export const DEFAULT_N = 100
/** The true accuracy the first experiment's slider offers, 5% to 95%. */
export const P_RANGE = { min: 0.05, max: 0.95, step: 0.05 } as const

/** Exams the first experiment sits; the second draws its intervals from the same exams, a hundred at a time. */
export const EXAMS = 1000
export const BATCH = 100
export const BATCHES = EXAMS / BATCH

/** A 95% interval reaches this many standard errors either side (the normal distribution's 2.5% point). */
export const Z95 = 1.96

/**
 * The seed. Chosen, among seeds tried, so that the first hundred exams at 100 questions show a typical picture: 95
 * of their 95% intervals cover the true accuracy (the long-run share is 95.0%, see exactCoverage) and the measured
 * spread of the thousand estimates is within 1% of the formula. Other batches (再考一百次) show other counts.
 */
export const SEED = 20292208

let us: Float64Array | null = null
/** Exam i's uniform number in [0, 1). */
export function examU(i: number): number {
  if (!us) {
    us = new Float64Array(EXAMS)
    for (let k = 0; k < EXAMS; k++) us[k] = rng(SEED + k).next()
  }
  return us[i]
}

const cdfs = new Map<string, Float64Array>()
/** P(count ≤ k) for k = 0…n, the count binomial(n, p). Computed in logs, so n = 1600 at p = 0.95 doesn't underflow. */
export function countCdf(n: number, p: number): Float64Array {
  const key = `${n}:${p}`
  const hit = cdfs.get(key)
  if (hit) return hit
  const c = new Float64Array(n + 1)
  if (p <= 0) c.fill(1)
  else if (p >= 1) c[n] = 1
  else {
    const lp = new Float64Array(n + 1)
    lp[0] = n * Math.log1p(-p)
    const odds = Math.log(p) - Math.log1p(-p)
    let top = lp[0]
    for (let k = 0; k < n; k++) {
      lp[k + 1] = lp[k] + Math.log((n - k) / (k + 1)) + odds
      if (lp[k + 1] > top) top = lp[k + 1]
    }
    let s = 0
    for (let k = 0; k <= n; k++) {
      s += Math.exp(lp[k] - top)
      c[k] = s
    }
    for (let k = 0; k <= n; k++) c[k] /= s
  }
  cdfs.set(key, c)
  return c
}

/** The probability of exactly k right, from the CDF. */
export function countPmf(n: number, p: number, k: number): number {
  const c = countCdf(n, p)
  return c[k] - (k > 0 ? c[k - 1] : 0)
}

/** How many questions exam i gets right, out of n, when each is right with chance p. */
export function examCount(i: number, n: number, p: number): number {
  const c = countCdf(n, p)
  const u = examU(i)
  let lo = 0
  let hi = n
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (c[m] > u) hi = m
    else lo = m + 1
  }
  return lo
}

/** The standard error of an accuracy measured on n questions, when each is right with chance p: √(p(1 − p)/n). */
export const standardError = (p: number, n: number) => Math.sqrt((p * (1 - p)) / n)

/** One exam's estimate and its 95% interval, the way it is worked out in practice: from that exam alone. */
export interface Interval {
  /** Which exam. */
  i: number
  right: number
  n: number
  /** right / n */
  est: number
  /** √(est(1 − est)/n): the standard error with the estimate put in for the unknown true accuracy. */
  se: number
  lo: number
  hi: number
  covers: boolean
}

export function intervalOf(i: number, right: number, n: number, z = Z95, truth = TRUE_P): Interval {
  const est = right / n
  const se = standardError(est, n)
  const lo = est - z * se
  const hi = est + z * se
  return { i, right, n, est, se, lo, hi, covers: lo <= truth && truth <= hi }
}

/** Exam i, n questions, drawn one way, with its interval. */
export function exam(i: number, n: number, sampling: Sampling = "random"): Interval {
  return intervalOf(i, examCount(i, n, rightChance(sampling)), n)
}

/** The hundred exams of a batch (0…9), each with its 95% interval. */
export function batch(b: number, n: number, sampling: Sampling): Interval[] {
  return Array.from({ length: BATCH }, (_, k) => exam(b * BATCH + k, n, sampling))
}

/** How many of a batch's intervals cover the true accuracy. */
export const coverage = (rows: Interval[]) => rows.filter((r) => r.covers).length

/** The first experiment: all thousand exams at n questions, true accuracy p, and how widely their estimates spread. */
export function spread(n: number, p: number) {
  const counts = new Int32Array(EXAMS)
  let sum = 0
  for (let i = 0; i < EXAMS; i++) {
    counts[i] = examCount(i, n, p)
    sum += counts[i] / n
  }
  const mean = sum / EXAMS
  let sq = 0
  let within = 0
  const se = standardError(p, n)
  for (let i = 0; i < EXAMS; i++) {
    const e = counts[i] / n
    sq += (e - mean) ** 2
    if (Math.abs(e - p) <= Z95 * se + 1e-12) within++
  }
  return {
    n,
    p,
    counts,
    /** The average of the thousand estimates. */
    mean,
    /** Their standard deviation, measured: how far an estimate typically lands from their average. */
    sd: Math.sqrt(sq / EXAMS),
    /** The formula's standard error. */
    se,
    /** How many of the thousand land within 1.96 standard errors of the true accuracy. */
    within,
  }
}

/** The bars of the first experiment's histogram: estimates grouped by bins of 1/min(n, 100) (whole percents from 100 questions up). */
export function histogram(counts: ArrayLike<number>, n: number) {
  const m = Math.min(n, 100)
  const bins = new Array<number>(m + 1).fill(0)
  for (let i = 0; i < counts.length; i++) bins[Math.floor((counts[i] * m) / n)]++
  return { width: 1 / m, bins: bins.map((count, b) => ({ lo: b / m, hi: Math.min(1, (b + 1) / m), count })) }
}

/** Exactly, from the binomial: the chance an estimate lands within 1.96 standard errors of the true accuracy. */
export function exactWithin(n: number, p: number): number {
  const se = standardError(p, n)
  let s = 0
  for (let k = 0; k <= n; k++) if (Math.abs(k / n - p) <= Z95 * se + 1e-12) s += countPmf(n, p, k)
  return s
}

/** Exactly, from the binomial: the chance a 95% interval worked out from one exam covers the true accuracy. */
export function exactCoverage(n: number, sampling: Sampling = "random"): number {
  const p = rightChance(sampling)
  let s = 0
  for (let k = 0; k <= n; k++) if (intervalOf(0, k, n).covers) s += countPmf(n, p, k)
  return s
}

/**
 * Which of exam i's n questions were the right ones, for the film's picture of a single exam: the count is the
 * exam's own, the positions a seeded shuffle (given how many are right, every arrangement is equally likely).
 */
export function examMarks(i: number, n: number, sampling: Sampling = "random"): boolean[] {
  const right = examCount(i, n, rightChance(sampling))
  const marks = new Array<boolean>(n).fill(false)
  for (const j of rng(SEED + 7 * EXAMS + i).sample(n, right)) marks[j] = true
  return marks
}
