/** How the lesson writes its numbers, so the page, the film and the tests write them the same way. */
export const bits2 = (x: number): string => x.toFixed(2)

/** A probability as a percentage: two places below 1%, one below 10%, none above. */
export function pct(p: number): string {
  const x = p * 100
  if (x === 0) return "0%"
  if (x > 99 && x < 100) return `${x.toFixed(1)}%`
  if (x >= 10) return `${Math.round(x)}%`
  if (x >= 1) return `${x.toFixed(1)}%`
  return `${x.toFixed(2)}%`
}
