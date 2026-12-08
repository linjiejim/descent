/*
 * One set of formatters for this lesson: the experiments, the numbers quoted in the text and the film, so a number
 * reads the same in all three.
 */
import { fixed } from "@/lab"

/** Two decimals with a real minus; a value that rounds to zero reads 0.00. */
export const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

/** Three decimals, for a cosine that is small on purpose. */
export const f3 = (v: number) => (Math.abs(v) < 0.0005 ? "0.000" : fixed(v, 3))

/** A share as a whole percentage: 0.4 → 40%. */
export const pct = (v: number) => `${Math.round(v * 100)}%`
