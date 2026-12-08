/*
 * One set of formatters for math/derivatives: the two experiments, the numbers quoted in the text and the film, so a
 * number reads the same in all three. (math/vectors keeps its own in format.ts.)
 */
import { fixed } from "@/lab"

/** A position on the 0.05 grid, or any short decimal, as typed, with a real minus: 1, −1.25, 0.2. */
export const fx = (v: number) => {
  const r = Math.round(v * 1e6) / 1e6
  return r === 0 ? "0" : String(r).replace("-", "−")
}

/** At most three decimals, trailing zeros dropped, with a real minus: 3, 2.1, 2.01, −0.527; rounding to zero reads 0. */
export const f3 = (v: number) => (Math.abs(v) < 5e-4 ? "0" : fixed(v, 3).replace(/\.?0+$/, ""))

/** Two decimals with a real minus; a value that rounds to zero reads 0.00. */
export const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

/** A slope the way the readouts show it (f3), or 没有 where there is no derivative. */
export const fSlope = (v: number | null) => (v === null || !Number.isFinite(v) ? "没有" : f3(v))

/**
 * A change in height in words: 降 0.527, 升高 0.554. 不变 only for a change of exactly 0; one too small to show is
 * said so with its direction (降不到 0.001), not reported as no change.
 */
export const fChange = (v: number, digits = 3) => {
  if (v === 0) return "不变"
  const m = digits === 2 ? f2(Math.abs(v)) : f3(Math.abs(v))
  if (Number(m.replace("−", "-")) === 0) return `${v < 0 ? "降" : "升高"}不到 ${digits === 2 ? "0.01" : "0.001"}`
  return v < 0 ? `降 ${m}` : `升高 ${m}`
}

/** A magnification: whole numbers, 1.5 below 10. */
export const fZoom = (m: number) => (m < 10 ? String(Math.round(m * 10) / 10) : String(Math.round(m)))
