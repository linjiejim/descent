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

/** x_霜 · x_j, each vector of length 1. Exported from the data to ten decimals, so every rounding on screen is the data's own. */
export const DOTS = [
  0.1829445078, 0.1077180082, 0.2343422884, 0.2921756676, 0.4804492722, 0.3586477071, 0.0759352194, 0.1353053831, 0.1326327055, 1,
]
/** The first four numbers of each character's vector, to ten decimals. */
export const HEADS = [
  [-0.0329556847, 0.2165659282, 0.0188318198, 0.2024420633],
  [0.2135403849, -0.1496984141, 0.0550361817, -0.1298853887],
  [0.0368375389, 0.0066977343, 0.1071637496, 0.1908854289],
  [0.027189435, 0.0173023678, -0.0889836056, 0.153249543],
  [0.1746571191, -0.0873285596, 0.0067175815, 0.0089567753],
  [-0.0670295861, 0.3016331375, -0.1460287412, 0.0071817414],
  [0.0650056882, 0.0150013127, 0.0425037192, -0.1225107202],
  [0.3040422811, 0.0131052707, 0.0209684332, 0.0838737327],
  [0.112466025, -0.1579879876, -0.101754975, 0.0455219625],
  [-0.1519656965, 0.0771889252, 0.026533693, 0.1857358512],
]

export const SCORES = DOTS.map((d) => GAIN * d)
export const WEIGHTS = softmaxVec(SCORES)
export const EXPS = SCORES.map(Math.exp)
export const EXP_SUM = EXPS.reduce((a, b) => a + b, 0)
/** The first four numbers of the output: the weighted average of the ten vectors. */
export const OUT = mix(WEIGHTS, HEADS)

export const f2 = (v: number) => v.toFixed(2)
/** The worked dot product is shown to three decimals, so its four products can be checked by hand. */
export const f3 = (v: number) => v.toFixed(3)
export const pct = (v: number) => `${Math.round(v * 100)}%`
