/*
 * One set of formatters for 决策边界与特征, so a number reads the same in the prose, the readouts and the film.
 */
import { fixed, sig } from "@/lab"

/** A share of the points as a percentage with one decimal: 53.5%. */
export const pct = (share: number) => `${(Math.round(share * 1000) / 10).toFixed(1)}%`

/** A weight or a coordinate: two decimals, real minus sign. */
export const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0.00" : fixed(v, 2))

/** A loss: three significant figures (0.686, 0.00470). */
export const fLoss = (v: number) => sig(v, 3)

/** The way a percentage is read aloud in the narration: 53.5% → 百分之五十三点五. */
export function pctSpoken(share: number): string {
  const s = pct(share).replace("%", "")
  const [int, dec] = s.split(".")
  const n = Number(int)
  const digits = "零一二三四五六七八九"
  const whole = (k: number): string => {
    if (k === 100) return "一百"
    if (k < 10) return digits[k]
    const tens = Math.floor(k / 10)
    const ones = k % 10
    return `${tens === 1 ? "" : digits[tens]}十${ones ? digits[ones] : ""}`
  }
  return `百分之${whole(n)}${dec && dec !== "0" ? `点${[...dec].map((d) => digits[Number(d)]).join("")}` : ""}`
}
