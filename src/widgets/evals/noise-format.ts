/** One set of formatters for evals/noise: the experiments, the numbers in the text and the film. */
/** A share as a whole percent: 0.649 → 65%. */
export const pct0 = (v: number) => v > 0 && v < 0.01 ? "小于 1%" : `${Math.round(v * 100)}%`
/** Percentage points, one decimal: 0.0264 → 2.6. */
export const pts1 = (v: number) => (Math.round(v * 1000) / 10).toFixed(1)
/** A difference in percentage points with its sign: 0.01 → +1.0. */
export const signed = (v: number) => `${v > 0.0005 ? "+" : v < -0.0005 ? "−" : ""}${Math.abs(Math.round(v * 1000) / 10).toFixed(1)}`
