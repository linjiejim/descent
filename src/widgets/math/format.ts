/*
 * One set of formatters for math/vectors: the experiments, the numbers quoted in the text and the film, so a number
 * reads the same in all three.
 */
import { fixed } from "@/lab"

/** A number on the experiment's grid (whole or half), as typed, with a real minus: 3, 1.5, −2. */
export const num = (v: number) => (Object.is(v, -0) || v === 0 ? "0" : String(v).replace("-", "−"))

/** The same, in brackets when negative, for a written-out product: 3 × (−1.5). */
export const term = (v: number) => (v < 0 ? `(${num(v)})` : num(v))

/** Two decimals with a real minus; a value that rounds to zero reads 0.00. */
export const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

/** Whole degrees. */
export const deg = (v: number) => `${Math.round(v)}°`

/** A vector as typed: (3, 1). */
export const vec = (v: number[], f: (x: number) => string = num) => `(${v.map(f).join(", ")})`
