import { rng } from "@/engine"

/*
 * evals/noise: two models on the same exam. Every number the lesson text, its two experiments and its film show is
 * computed here.
 *
 * The setting (a simulation, so the truth is known): the stronger model is right on 71% of a very large pool of
 * questions, the weaker on 70%. Each drawn question falls in one of four boxes: both right, both wrong, only the
 * stronger right, only the weaker right. `disc` is the share of questions on which exactly one of them is right;
 * the two "only" shares differ by the true gap, so the accuracies stay 71% and 70% whatever `disc` is.
 */

export const P_STRONG = 0.71
export const P_WEAK = 0.7
export const GAP = P_STRONG - P_WEAK
/** Share of questions on which exactly one model is right, in the game and at the start of the second experiment. */
export const DISC = 0.07
/** When each model is right or wrong independently of the other. */
export const DISC_INDEPENDENT = P_STRONG * (1 - P_WEAK) + P_WEAK * (1 - P_STRONG)
export const DISC_STEPS = [0.03, 0.07, 0.15, 0.25, DISC_INDEPENDENT] as const

export const Z95 = 1.96
export const N_GAME = 100
export const N_STEPS = [100, 200, 500, 1000, 2000, 5000, 10000, 20000] as const
export const ROUNDS = 20

export interface Boxes {
  both: number
  onlyStrong: number
  onlyWeak: number
  neither: number
}
export function boxes(disc: number = DISC): Boxes {
  const onlyStrong = (disc + GAP) / 2
  const onlyWeak = (disc - GAP) / 2
  const both = P_STRONG - onlyStrong
  return { both, onlyStrong, onlyWeak, neither: 1 - both - onlyStrong - onlyWeak }
}

/** 0 both right, 1 only the stronger, 2 only the weaker, 3 neither. */
export type Kind = 0 | 1 | 2 | 3
export function kindOf(u: number, disc: number = DISC): Kind {
  // ordered so that moving `disc` changes as few questions as possible: the agreeing boxes are at the two ends
  const b = boxes(disc)
  if (u < b.both) return 0
  if (u < b.both + b.onlyStrong) return 1
  if (u < b.both + b.onlyStrong + b.onlyWeak) return 2
  return 3
}

export interface Exam {
  n: number
  counts: [number, number, number, number]
  /** right answers */
  strong: number
  weak: number
}

/** The first `n` questions of batch `seed`: more questions add to the ones already there. */
export function exam(seed: number, n: number, disc: number = DISC): Exam {
  const r = rng(seed)
  const counts: Exam["counts"] = [0, 0, 0, 0]
  for (let i = 0; i < n; i++) counts[kindOf(r.next(), disc)]++
  return { n, counts, strong: counts[0] + counts[1], weak: counts[0] + counts[2] }
}

/** The question-by-question boxes of one batch, for pictures. */
export function kinds(seed: number, n: number, disc: number = DISC): Kind[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => kindOf(r.next(), disc))
}

export interface Diff {
  /** stronger minus weaker, as a share */
  diff: number
  /** standard error treating the two scores as coming from two unrelated exams */
  seUnpaired: number
  /** standard error from the per-question differences (+1, −1, 0) */
  sePaired: number
}
function pairedSE(n: number, disagreements: number, diff: number) {
  return Math.sqrt(Math.max(0, disagreements / n - diff * diff) / n)
}

/** Enumerate small samples by disagreement count, then by the stronger model's wins. */
export function smallSampleCoverage(n: number, disc: number) {
  const share = boxes(disc).onlyStrong / disc
  let coverage = 0
  binomialPmf(n, disc).forEach((pm, m) => {
    binomialPmf(m, share).forEach((pk, k) => {
      const diff = (2 * k - m) / n
      if (Math.abs(diff - GAP) <= Z95 * pairedSE(n, m, diff)) coverage += pm * pk
    })
  })
  return coverage
}

export function difference(e: Exam): Diff {
  const { n, strong, weak, counts } = e
  const a = strong / n
  const b = weak / n
  const diff = a - b
  const seUnpaired = Math.sqrt((a * (1 - a) + b * (1 - b)) / n)
  const sePaired = pairedSE(n, counts[1] + counts[2], diff)
  return { diff, seUnpaired, sePaired }
}

/** Variance of one question's contribution to the difference, from the setting itself. */
export const varPaired = (disc: number = DISC) => disc - GAP * GAP
export const varUnpaired = P_STRONG * (1 - P_STRONG) + P_WEAK * (1 - P_WEAK)
/** Questions needed for the 95% half-width to come down to `half` (a share), with the setting's own variances. */
export const questionsFor = (variance: number, half: number = GAP) => Math.ceil((Z95 * Z95 * variance) / (half * half) - 1e-9)

// ── the judging rule "the higher score is the stronger model" ──────────────────────────────────────────────────
function logFactorials(n: number): Float64Array {
  const f = new Float64Array(n + 1)
  for (let i = 2; i <= n; i++) f[i] = f[i - 1] + Math.log(i)
  return f
}

const ruleCache = new Map<string, number>()
/**
 * The chance, over fresh exams of `n` questions, that the rule names the stronger model (a tie counts half: a coin).
 * Exact: condition on how many questions the two disagree on (binomial), then on how those split (binomial).
 */
export function ruleRight(n: number, disc: number = DISC): number {
  const key = `${n}:${disc}`
  const hit = ruleCache.get(key)
  if (hit !== undefined) return hit
  const lf = logFactorials(n)
  const pmf = (m: number, k: number, lp: number, lq: number) => Math.exp(lf[m] - lf[k] - lf[m - k] + k * lp + (m - k) * lq)
  const share = boxes(disc).onlyStrong / disc
  const ls = Math.log(share)
  const lw = Math.log(1 - share)
  const mean = n * disc
  const sd = Math.sqrt(n * disc * (1 - disc))
  const lo = Math.max(0, Math.floor(mean - 9 * sd))
  const hi = Math.min(n, Math.ceil(mean + 9 * sd))
  let total = 0
  for (let m = lo; m <= hi; m++) {
    const pm = pmf(n, m, Math.log(disc), Math.log(1 - disc))
    let win = 0
    if (m === 0) win = 0.5
    else {
      for (let k = Math.floor(m / 2) + 1; k <= m; k++) win += pmf(m, k, ls, lw)
      if (m % 2 === 0) win += 0.5 * pmf(m, m / 2, ls, lw)
    }
    total += pm * win
  }
  ruleCache.set(key, total)
  return total
}

/** P(k right out of `rounds`) when each round is right with chance p. */
export function binomialPmf(rounds: number, p: number): number[] {
  const lf = logFactorials(rounds)
  return Array.from({ length: rounds + 1 }, (_, k) => Math.exp(lf[rounds] - lf[k] - lf[rounds - k] + (k ? k * Math.log(p) : 0) + (rounds - k ? (rounds - k) * Math.log(1 - p) : 0)))
}
/** P(at least k right) by pure guessing. */
export const guessAtLeast = (k: number, rounds: number = ROUNDS) => binomialPmf(rounds, 0.5).slice(k).reduce((a, x) => a + x, 0)

// ── the game ──────────────────────────────────────────────────────────────────────────────────────────────────
export interface Round {
  exam: Exam
  /** which label, 甲 (0) or 乙 (1), the stronger model wears this round */
  strongAt: 0 | 1
  /** the two scores in label order */
  scores: [number, number]
  /** what the rule names: the label with the higher score, or null on a tie */
  rule: 0 | 1 | null
  autoPick: 0 | 1
}
export function round(game: number, i: number): Round {
  const r = rng(31000 + game * 997 + i)
  const strongAt = (r.next() < 0.5 ? 0 : 1) as 0 | 1
  const e = exam(52000 + game * 991 + i, N_GAME)
  const scores: [number, number] = strongAt === 0 ? [e.strong, e.weak] : [e.weak, e.strong]
  const rule = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1
  return { exam: e, strongAt, scores, rule, autoPick: rule ?? (r.next() < 0.5 ? 0 : 1) }
}
/** Rounds the rule gets on these rounds; a tie counts half. */
export const ruleScore = (rounds: Round[]) => rounds.reduce((s, x) => s + (x.rule === null ? 0.5 : x.rule === x.strongAt ? 1 : 0), 0)

/** The expected top score (a share) among `models` equally good ones, each on its own `n` questions. */
export function expectedTop(models: number, n: number, p: number): number {
  const pmf = binomialPmf(n, p)
  let cdf = 0
  let prev = 0
  let e = 0
  for (let k = 0; k <= n; k++) {
    cdf += pmf[k]
    const now = Math.pow(Math.min(1, cdf), models)
    e += (k / n) * (now - prev)
    prev = now
  }
  return e
}
