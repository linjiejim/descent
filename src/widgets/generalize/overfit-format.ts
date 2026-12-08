/*
 * One set of formatters for 「过拟合」: the experiments' readouts, the numbers the lesson's text quotes and the film's
 * captions all go through these, so a number reads the same everywhere.
 */
import { formatCount, sig } from "@/lab"
import { ZERO } from "./overfit"

/**
 * A loss: three decimals under 1 (0.104, 0.091), three significant figures from 1 up (8.83), two significant
 * figures under 0.01 (0.0084); exactly zero (a curve through every point) reads "0", tiny reads "不到 0.0001".
 */
export function fLoss(v: number): string {
  if (!Number.isFinite(v)) return "—"
  if (v <= ZERO) return "0"
  if (v < 1e-4) return "不到 0.0001"
  if (v < 0.01) return sig(v, 2)
  if (v < 1) return v.toFixed(3)
  if (v >= 100) return String(Math.round(v))
  return sig(v, 3)
}

/** A step count the way Chinese text writes it: 8, 1024, 100 万. */
export const fSteps = (n: number) => formatCount(n)

/** How many times larger, one decimal under 10, whole above: 3.4 倍, 85 倍. */
export const fTimes = (v: number) => (v < 10 ? sig(v, 2) : String(Math.round(v)))

/** A goal's bar, two decimals as the goal is set: 0.13. */
export const fBar = (v: number) => String(Number(v.toFixed(2)))

/** The exact step count, as the experiment uses it: 6973, 12,345, 1,000,000 (never rounded to three figures). */
export const fExact = (n: number) => (n < 10000 ? String(n) : n.toLocaleString("en-US"))
