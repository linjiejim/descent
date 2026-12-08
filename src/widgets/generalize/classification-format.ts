/*
 * One set of formatters for generalize/classification: the experiments, the numbers quoted in the text and the film,
 * so a number reads the same in all three.
 */
import { fixed, percent, trace } from "@/lab"
import { CLASSES, N } from "./classification"

/** A score: two decimals with a real minus. */
export const fScore = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

/** A probability: three decimals (0.776, 0.055); "≈ 1" and "≈ 0" where three decimals would print 1.000 or 0.000, which are not exact. */
export const fP = (p: number) => (p >= 0.9995 && p < 1 ? "≈ 1" : p > 0 && p < 0.0005 ? "≈ 0" : p.toFixed(3))

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }

/**
 * A probability inside −ln(…): three decimals while that says something, a power of ten below 0.001 so the loss
 * beside it does not look like −ln 0: 0.055, 8.3 × 10⁻¹⁴.
 */
export function fPExact(p: number): string {
  if (p >= 0.9995 && p < 1) return "≈ 1"
  if (p >= 0.001) return p.toFixed(3)
  if (p <= 0) return "0"
  const e = Math.floor(Math.log10(p))
  const m = p / 10 ** e
  return `${m.toFixed(1)} × 10${String(e)
    .split("")
    .map((c) => SUP[c])
    .join("")}`
}

/** A cross-entropy: three decimals; two once it passes 10. */
export const fCE = (v: number) => (v > 0 && v < 0.0005 ? "≈ 0" : v >= 10 ? v.toFixed(2) : v.toFixed(3))

/** How many of the 60 are right: 53/60. */
export const fCorrect = (c: number) => `${c}/${N}`

/** Accuracy as a percentage, one decimal: 88.3%. */
export const fAcc = (c: number) => percent(c / N, 1)

/** A share of the loss: whole percent, one decimal once it is within half a percent of everything (99.9%, not 100%). */
export const fShare = (s: number) => (s >= 0.995 && s < 1 ? percent(s, 1) : percent(s, 0))

/** A scale factor: × 3, × 0.5. */
export const fScale = (c: number) => `× ${c}`

/** A class's name: "A 类". */
export const className = (k: number) => `${CLASSES[k]} 类`

/** Each class's colour, here and in the film: A blue, B teal, C pink. Shapes carry the class too (circle, square, triangle). */
export const CLASS_COLORS = [trace.data, trace.second, trace.third] as const
/** The loss, as everywhere in the course. */
export const LOSS_C = trace.loss
/** Accuracy: right answers. */
export const ACC_C = trace.good
/** A point the model gets wrong. */
export const WRONG_C = trace.error
