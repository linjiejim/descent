import type { Checkup } from "./deep-nets"

/*
 * How the lesson's widgets and text say what the checkup measured: one set of formatters and one verdict, so the
 * readouts, the notes and the numbers quoted in the prose read the same.
 */

/** The ratio axis the checkup charts share: 1e-6 … 1e6 (a value outside is drawn at the edge). */
export const RATIO_AXIS = { min: 1e-6, max: 1e6, ticks: [1e-6, 1e-3, 1, 1e3, 1e6] } as const

/** A size relative to a reference as text: 0.0064, 1.04, 17.5, 3.4e3, 2.7e-5; "溢出" when it is not a finite number. */
export function fRatio(v: number): string {
  if (!Number.isFinite(v)) return "溢出"
  if (v === 0) return "0"
  const a = Math.abs(v)
  if (a >= 1000 || a < 0.001) return v.toExponential(1).replace("e+", "e")
  if (a >= 100) return v.toFixed(0)
  if (a >= 10) return v.toFixed(1)
  if (a >= 1) return v.toFixed(2)
  return v.toPrecision(2)
}

/** Axis tick text: 1e-6, 1e-3, 1, 1e3, 1e6. */
export const fTick = (v: number) => (v === 1 ? "1" : v.toExponential(0).replace("e+", "e"))

/** A value for the chart: finite, inside the axis (the edge for anything beyond it, the top for overflow). */
export const onAxis = (v: number) => (Number.isFinite(v) ? Math.min(RATIO_AXIS.max, Math.max(RATIO_AXIS.min, v)) : RATIO_AXIS.max)

export type Verdict = "vanish" | "explode" | "steady"

/** The size of the last layer's output against the first's, and of the first layer's gradient against the last's. */
export function ends(c: Checkup): { out: number; grad: number } {
  return { out: c.outRel[c.outRel.length - 1], grad: c.gradRel[0] }
}

/** Beyond a factor of 100 either way a checkup reads as 消失 or 爆炸; inside that it reads as steady. */
export const VERDICT_FACTOR = 100

export function verdict(c: Checkup): Verdict {
  const { out, grad } = ends(c)
  if (!Number.isFinite(out) || !Number.isFinite(grad) || out > VERDICT_FACTOR || grad > VERDICT_FACTOR) return "explode"
  if (out < 1 / VERDICT_FACTOR || grad < 1 / VERDICT_FACTOR) return "vanish"
  return "steady"
}
