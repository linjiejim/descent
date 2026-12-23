import { softmaxVec } from "@/engine"
import { GAIN, SENTENCE, mix } from "@/widgets/attention/attention-idea"

/*
 * The film's numbers: 霜 asking in the line's original order, on the same character vectors as the lesson's second
 * experiment. Only what the picture shows is stored (the ten dot products with 霜 and each vector's first four
 * numbers), so the film does not carry the 3048-character table; film.test.ts holds both to
 * public/data/representations/char-vectors.json.
 */

export const CHARS = SENTENCE
export const ASKER = SENTENCE.indexOf("霜")
export const GUANG = SENTENCE.indexOf("光")
/** How many of the 64 numbers are drawn. */
export const SHOWN = 4

/** x_霜 · x_j, each vector of length 1. */
export const DOTS = [0.182945, 0.107718, 0.234342, 0.292176, 0.480449, 0.358648, 0.075935, 0.135305, 0.132633, 1]
/** The first four numbers of each character's vector. */
export const HEADS = [
  [-0.033, 0.2166, 0.0188, 0.2024],
  [0.2135, -0.1497, 0.055, -0.1299],
  [0.0368, 0.0067, 0.1072, 0.1909],
  [0.0272, 0.0173, -0.089, 0.1532],
  [0.1747, -0.0873, 0.0067, 0.009],
  [-0.067, 0.3016, -0.146, 0.0072],
  [0.065, 0.015, 0.0425, -0.1225],
  [0.304, 0.0131, 0.021, 0.0839],
  [0.1125, -0.158, -0.1018, 0.0455],
  [-0.152, 0.0772, 0.0265, 0.1857],
]

export const SCORES = DOTS.map((d) => GAIN * d)
export const WEIGHTS = softmaxVec(SCORES)
export const EXPS = SCORES.map(Math.exp)
export const EXP_SUM = EXPS.reduce((a, b) => a + b, 0)
/** The first four numbers of the output: the weighted average of the ten vectors. */
export const OUT = mix(WEIGHTS, HEADS)

export const f2 = (v: number) => v.toFixed(2)
export const pct = (v: number) => `${Math.round(v * 100)}%`
