/*
 * One set of formatters for 「怎么算学会了」: the experiments, the numbers quoted in the text and the film all print a
 * number the same way.
 */

/** A share as a percentage with one decimal: 0.97777 → 「97.8%」. */
export const pct = (v: number) => `${(v * 100).toFixed(1)}%`

/** A share as a whole percentage: 0.6667 → 「67%」 (the film's coin flips). */
export const pct0 = (v: number) => `${Math.round(v * 100)}%`

/** A radius or a threshold as written on the slider: 0.07, 0.6, 1. */
export const num = (v: number) => String(Number(v.toPrecision(3)))

/** Shares that may be 0 / 0: 「—」 when there is nothing to divide by. */
export const pctOrDash = (v: number | null) => (v === null ? "—" : pct(v))
