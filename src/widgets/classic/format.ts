/*
 * One set of formatters for classic/unsupervised: the experiments, the numbers quoted in the text and the film, so a
 * number reads the same in all three.
 */
import { fixed } from "@/lab"

/** A k-means loss (sum of squared distances): one decimal, 677.5. */
export const fLoss = (v: number) => fixed(v, 1)

/** A share as a percentage with one decimal: 15.7%. */
export const pct1 = (v: number) => `${fixed(v * 100, 1)}%`

/** A share as a whole percentage: 94%. */
export const pct0 = (v: number) => `${Math.round(v * 100)}%`

/** Two decimals with a real minus. */
export const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))
