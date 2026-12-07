/*
 * How 「先玩五分钟」 writes its numbers, shared by the experiments, the text (play-numbers.ts) and the tests.
 * No imports, so the Node scripts in scripts/data/start/ can use it too.
 */

/** A probability as the page writes it: one decimal, or "<0.1%" for anything above 0 that would round to 0. */
export function pct(p: number): string {
  if (!Number.isFinite(p)) return "—"
  if (p > 0 && p < 0.0005) return "<0.1%"
  return `${(p * 100).toFixed(1)}%`
}

/** A count in 万 with one decimal: 331904 → "33.2 万". */
export function wan(n: number): string {
  return `${(n / 1e4).toFixed(1)} 万`
}
