/*
 * One set of formatters for 训练诊断: the experiments' readouts, the notes, the numbers quoted in the text and the
 * film, so a number reads the same everywhere.
 */
import { fixed } from "@/lab"

/** A loss: three decimals (0.693, 0.072). */
export const fLoss = (v: number) => (Number.isFinite(v) ? fixed(v, 3) : "发散")

/** A learning rate as written in the lesson: 0.0005, 0.005, 0.2. */
export const fLr = (v: number) => String(Number(v.toPrecision(2)))

/** A share as a whole percent: 97.5%. */
export const fPct = (v: number) => `${Number((v * 100).toFixed(1))}%`
