/*
 * One set of formatters and colours for neurons/neuron: the experiments, the numbers quoted in the text and the film,
 * so a number reads the same in all three.
 */
import { fixed, trace } from "@/lab"

/** A slider value as typed, one decimal at most, with a real minus: 1, −1.5, 0.3. */
export const num = (v: number) => {
  const r = Math.round(v * 1e6) / 1e6
  return r === 0 ? "0" : String(r).replace("-", "−")
}

/** The same, in brackets when negative, for a written-out product: 1 × (−1.5). */
export const term = (v: number) => (v < 0 ? `(${num(v)})` : num(v))

/** Two decimals with a real minus; a value that rounds to zero reads 0.00. */
export const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

/** A number that may be on the slider grid: as typed when it is (0, 1, 2.5, −1.5), else to two decimals. */
export const short = (v: number) => (Math.abs(v - Math.round(v * 10) / 10) < 1e-9 ? num(v) : f2(v))

/** An input pair as typed: (1, 0). */
export const pair = (v: number[]) => `(${v.map(num).join(", ")})`

/** Colours: the meanings are the course's (src/lab/colors.ts). */
export const IN_C = trace.data // the inputs
export const W_C = trace.weights // the weights (and their arrow)
export const B_C = trace.second // the bias
export const Z_C = trace.third // the weighted sum
export const OUT_C = trace.fourth // the gate and its output
export const RIGHT_C = trace.good
export const WRONG_C = trace.error
