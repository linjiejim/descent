/*
 * One set of formatters for math/statistics: the experiments, the numbers quoted in the text and the film, so a number
 * reads the same in all three. Accuracies are percents; standard errors and interval half-widths are percentage
 * points (a standard error of 0.0458 is "4.6 个百分点").
 */

/** An accuracy as a percent, one decimal, a trailing .0 dropped: 0.74 → 74%, 0.70625 → 70.6%. */
export function pct(v: number): string {
  const r = Math.round(v * 1000) / 10
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)}%`
}

/** An accuracy as a percent, always one decimal: 0.654 → 65.4%. */
export const pct1 = (v: number) => `${(Math.round(v * 1000) / 10).toFixed(1)}%`

/** Percentage points, one decimal: 0.0458 → 4.6. */
export const pts = (v: number) => (Math.round(v * 1000) / 10).toFixed(1)

/** Percentage points, two decimals, for the Deeper's arithmetic: 0.04583 → 4.58. */
export const pts2 = (v: number) => (Math.round(v * 10000) / 100).toFixed(2)
