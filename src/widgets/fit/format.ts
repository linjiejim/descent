/*
 * One set of formatters for this lesson's widgets and the numbers quoted in its text, so a number reads the same
 * in the prose, the readouts and the step-through.
 */
import { fixed, sig } from "@/lab"

/** Three decimals with a real minus sign: parameters, gradients, the step-through's numbers. */
export const f3 = (v: number) => (Math.abs(v) < 5e-4 ? "0.000" : fixed(v, 3))

/** A loss: four significant figures (5.023, 0.06042). */
export const fLoss = (v: number) => (v >= 1000 ? String(Math.round(v)) : sig(v, 4))

/** A learning rate the way the slider shows it: three significant figures. */
export const fLr = (v: number) => sig(v, 3)

/** For TeX: the same text with an ASCII minus (KaTeX sets it as a minus sign). */
export const tex = (s: string) => s.replace("−", "-")
