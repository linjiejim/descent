import { sig } from "@/lab"

/*
 * The arithmetic of math/logs-entropy, in one place: the two experiments, the numbers the lesson text quotes and the
 * film all call these functions, so a number reads the same everywhere and the tests can hold them to one another.
 *
 *   信息量 (self-information) of an outcome the guess gave probability q:  log₂(1/q) bits, ∞ when q = 0
 *   熵 (entropy) of a distribution p:                                       Σ pᵢ · log₂(1/pᵢ)
 *   交叉熵 (cross-entropy) of a guess q, scored against what happened p:    Σ pᵢ · log₂(1/qᵢ)
 *
 * Outcomes that never happen (pᵢ = 0) count nothing, whatever q gives them (the 0 · log 0 = 0 convention). On the
 * second experiment's record, the cross-entropy is worked out the way the page says it: each of the 20 days scored
 * on its own, then averaged; the tests check that this equals Σ pᵢ · log₂(1/qᵢ) with p the record's shares.
 * docs/facts/math/logs-entropy.md has the derivations.
 */

export type Dist = number[]

/** The information in an outcome of probability p, in bits: how many times 1 is halved to get down to p. */
export function bits(p: number): number {
  if (!(p > 0)) return Infinity
  if (p >= 1) return 0
  return -Math.log2(p)
}

/** The same in nats (natural log), what the course's models are trained with: bits × ln 2. */
export const nats = (p: number): number => (p > 0 ? (p >= 1 ? 0 : -Math.log(p)) : Infinity)

/** Bits in one nat: 1 / ln 2. */
export const BITS_PER_NAT = 1 / Math.LN2

/** A guess scored against what happened: Σ pᵢ · log₂(1/qᵢ), counting only outcomes that happen (pᵢ > 0). */
export function crossEntropy(p: Dist, q: Dist): number {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    if (!(p[i] > 0)) continue
    s += p[i] * bits(q[i] ?? 0)
  }
  return s
}

/** The average information when outcomes come as p and the guess is p itself. */
export const entropy = (p: Dist): number => crossEntropy(p, p)

/** How far a guess sits above the floor: cross-entropy − entropy (the KL divergence), ≥ 0. */
export const gap = (p: Dist, q: Dist): number => crossEntropy(p, q) - entropy(p)

/** Every outcome alike. */
export const uniform = (n: number): Dist => Array.from({ length: n }, () => 1 / n)

/** Weights to probabilities: each weight ÷ their sum. null when every weight is 0 (no guess yet). */
export function normalize(w: number[]): Dist | null {
  const total = w.reduce((s, x) => s + Math.max(0, x), 0)
  if (!(total > 0)) return null
  return w.map((x) => Math.max(0, x) / total)
}

// ── 实验一「两件事都发生」 ──────────────────────────────────────────────────────
/**
 * 甲's and 乙's probabilities run from 1/1024 to 1 on log sliders: the slider's position is then the bits (a
 * hundredth of a bit a notch), and every whole number of bits, 1/2, 1/4 … 1/1024, sits exactly on a notch.
 */
export const P_RANGE = { min: 1 / 1024, max: 1 } as const
export const P1_START = 0.5
export const P2_START = 0.25
/** The ruler runs from 0 to this many bits: 10 each at the most, 20 together. */
export const RULER_BITS = 20

/**
 * How much of the ruler the first experiment shows: the shortest of 8, 12, 16, 20 bits that holds both bars with
 * room to spare, and how often a probability is written along the top (every bit, every 2, every 4).
 */
export function rulerSpan(totalBits: number): { span: number; every: number } {
  const span = [8, 12, 16, RULER_BITS].find((s) => totalBits <= s - 0.6) ?? RULER_BITS
  return { span, every: span <= 8 ? 1 : span <= 16 ? 2 : 4 }
}

/**
 * A slider value snapped onto a whole number of bits when it is within 0.006 bits of one (a notch is 0.01): the log slider
 * rounds to three significant figures (1/32 comes out 0.0312), and 1/32 should read exactly 5 bits.
 */
export function snapHalving(p: number): number {
  const b = -Math.log2(p)
  const k = Math.round(b)
  return Math.abs(b - k) < 0.006 ? 2 ** -k : p
}

/** Both of two independent things happening: the probabilities multiply, the bits add. */
export function both(p1: number, p2: number) {
  const p = p1 * p2
  return { p, bits: bits(p), sum: bits(p1) + bits(p2) }
}

// ── 实验二「给天气预报打分」 ────────────────────────────────────────────────────
export type Weather = "sun" | "cloud" | "rain"
export const WEATHERS: readonly Weather[] = ["sun", "cloud", "rain"]
export const WEATHER_LABEL: Record<Weather, string> = { sun: "晴", cloud: "多云", rain: "雨" }

/** The record the forecasts are scored on: 20 days, 12 sunny, 5 cloudy, 3 rainy. Made up for the lesson. */
export const RECORD: Record<Weather, number> = { sun: 12, cloud: 5, rain: 3 }
export const RECORD_DAYS = WEATHERS.reduce((s, w) => s + RECORD[w], 0)
/** The days in order, as the chart lays them out: the sunny ones first, then cloudy, then rainy. */
export const DAYS: readonly number[] = WEATHERS.flatMap((w, i) => Array.from({ length: RECORD[w] }, () => i))
/** Each weather's share of the record: what "happened", as a distribution. */
export const RECORD_SHARE: Dist = WEATHERS.map((w) => RECORD[w] / RECORD_DAYS)

/** The weights on the sliders: 0 to 20 each, whole numbers. They open alike, every weather one third. */
export const WEIGHT_RANGE = { min: 0, max: 20, step: 1 } as const
export const WEIGHTS_START: readonly number[] = [5, 5, 5]

/** Each day's information under a guess, in the chart's order. */
export const dayBits = (q: Dist): number[] => DAYS.map((i) => bits(q[i]))

/** The cross-entropy on the record, as the page says it: every day scored, then the average over the 20 days. */
export function recordScore(q: Dist): number {
  const each = dayBits(q)
  if (each.some((b) => b === Infinity)) return Infinity
  return each.reduce((s, b) => s + b, 0) / each.length
}

/** The floor on this record: the entropy of its shares, reached by guessing exactly those shares. */
export const FLOOR = entropy(RECORD_SHARE)
/** Every weather one third: log₂ 3 bits every day, whatever the weather. */
export const UNIFORM_SCORE = recordScore(uniform(3))

/** The forecasts the film and the prediction talk about. */
export const FORECASTS = {
  /** The film's forecaster: half cloudy, a quarter each for sun and rain. Whole bits every day: 2, 1, 2. */
  film: [0.25, 0.5, 0.25],
  /** The prediction's 乙: nine tenths sunny. */
  sure: [0.9, 0.05, 0.05],
  /** The film's last turn: the record's sun share kept, the rest on cloud, rain given nothing (the card in the film shows 60%, 40%, 0%). */
  noRain: [0.6, 0.4, 0],
} as const satisfies Record<string, Dist>

/** The challenge's goals, judged in one place (ForecastLab). */
export const GOALS = {
  /** Goal 1: below every-weather-a-third. */
  beat: UNIFORM_SCORE,
  /** Goal 2: within this of the floor (the floor is 1.353; the bar is 1.36). */
  near: 1.36,
  /** Goal 3: surer of sun than the record (above its 60%), something left for the others, and still above goal 1's bar. */
  sureAbove: RECORD_SHARE[0],
} as const

/** What each goal makes of a guess. Exported for the tests. */
export function judge(w: number[]) {
  const q = normalize(w)
  if (!q) return { q, score: NaN, beat: false, near: false, sure: false }
  const score = recordScore(q)
  const surer = q[0] > RECORD_SHARE[0] + 1e-12
  const allSome = q.every((x) => x > 0)
  return {
    q,
    score,
    beat: score < GOALS.beat - 1e-12,
    near: score < GOALS.near,
    sure: allSome && surer && score > GOALS.beat + 1e-12,
  }
}

// ── 片子里的例子 ─────────────────────────────────────────────────────────────
/** 90% sunny, 10% rain: chapters 1, 3, 4. */
export const SKY: Dist = [0.9, 0.1]
/** One coin, two, three; and a hundred, all heads. */
export const COINS = [1, 2, 3].map((n) => ({ n, p: 0.5 ** n, bits: bits(0.5 ** n) }))
export const HUNDRED = { p: 0.5 ** 100, bits: bits(0.5 ** 100) }

/** How many zeros come right after the decimal point of a number between 0 and 1: 0.000789 → 3. */
export function zerosAfterPoint(p: number): number {
  if (!(p > 0 && p < 1)) return 0
  return Math.ceil(-Math.log10(p)) - 1
}

// ── 格式 ─────────────────────────────────────────────────────────────────────
/** Bits as the page shows them: three decimals; ∞ as 无穷大. */
export const fBits = (v: number): string => (v === Infinity ? "无穷大" : Number.isNaN(v) ? "—" : (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3))
/**
 * A cross-entropy next to the bars it is judged against (every weather a third, 1.36): three decimals, and four when
 * the three-decimal figure would read exactly like the bar although the score is on the other side of it.
 */
export function fScore(v: number): string {
  if (!Number.isFinite(v)) return fBits(v)
  const bars = [UNIFORM_SCORE, GOALS.near]
  const t = bars.find((x) => fBits(v) === fBits(x) && Math.abs(v - x) > 1e-9)
  return t === undefined ? fBits(v) : v.toFixed(4)
}
/** A distance above the floor: three decimals, "不到 0.001" when it would round to nothing. */
export const fGap = (d: number): string => (!Number.isFinite(d) ? fBits(d) : d < 5e-4 ? (d < 1e-9 ? "0" : "不到 0.001") : fBits(d))
/** Bits with their unit: "1.585 比特"; ∞ reads 无穷大, with no unit. */
export const fBitsUnit = (v: number): string => (v === Infinity ? "无穷大" : Number.isNaN(v) ? "—" : `${fBits(v)} 比特`)
/** Bits as the film says them: two decimals (0.15, 3.32); whole numbers stay whole (1, 2). */
export const fBits2 = (v: number): string => (v === Infinity ? "无穷大" : Number.isInteger(Math.round(v * 1e9) / 1e9) ? String(Math.round(v)) : (Math.round(v * 100) / 100).toFixed(2))
/** The guess slider before the first experiment: three significant figures. */
export const fGuess = (v: number): string => sig(v, 3)
/** A probability as a percentage, one decimal at most: 33.3%, 60%. */
export const fPct = (q: number): string => `${sig(q * 100, q * 100 >= 10 ? 3 : 2).replace(/\.0+$/, "")}%`
/** A probability written out as a decimal, three significant figures: 0.5, 0.125, 0.000977, 0.000000954. */
export const fP = (p: number): string => (p >= 1e-4 || p <= 0 ? sig(p, 3) : p.toFixed(zerosAfterPoint(p) + 3))
