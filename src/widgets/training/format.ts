/*
 * One set of formatters for training/autograd: the step-through, the nudge check, the numbers the text quotes and the
 * film, so a number reads the same in all of them.
 */
import { fixed } from "@/lab"

/** Up to three decimals, trailing zeros dropped, with a real minus: 2, 0.5, 0.462, −1.076. */
export const fv = (v: number) => {
  if (Math.abs(v) < 5e-4) return "0"
  return fixed(v, 3).replace(/\.?0+$/, "")
}

/** The same, in brackets when negative, for a written-out product: 0.786 × (−1.076). */
export const ft = (v: number) => (v < 0 && fv(v) !== "0" ? `(${fv(v)})` : fv(v))

/** For TeX: an ASCII minus (KaTeX sets it as a minus sign). */
export const tex = (s: string) => s.replace(/−/g, "-")

/** Ten significant figures, for comparing the engine's gradient with a nudged estimate digit by digit. */
export const f10 = (v: number) => v.toPrecision(10).replace("-", "−")

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }
/** A power of ten as it is written: 10⁻⁸. */
export const pow10 = (k: number) => `10${String(k).replace(/[-0-9]/g, (c) => SUP[c])}`

/** A small positive number in scientific form with two figures: 2.4 × 10⁻⁴; plain when it is 0.01 or more. */
export function sci(v: number): string {
  if (!Number.isFinite(v)) return "—"
  if (v === 0) return "0"
  if (v >= 0.01) return v >= 0.1 ? v.toFixed(2) : v.toFixed(3)
  const k = Math.floor(Math.log10(v))
  let m = v / 10 ** k
  let e = k
  if (Number(m.toFixed(1)) >= 10) {
    m /= 10
    e += 1
  }
  return `${m.toFixed(1)} × ${pow10(e)}`
}

/** A relative error as a percentage when it is large enough to read that way: 21.5%. */
export const pct = (v: number) => `${(v * 100).toFixed(v >= 0.1 ? 1 : 2)}%`
