import { META, SIZES, LENGTHS, GOOD, longestGood, run, fPct } from "./seq2seq"

/*
 * Numbers the lesson text and the film quote, rendered from the same trained-model data as the experiment, so the
 * prose cannot drift from it. <S2sNum k="plain16x8" /> in the MDX.
 */

const acc = (d: number, n: number, m: "plain" | "attn") => fPct(run(d, n, m).tokenAcc)

/** The settings the text and the film call out. Exported so the film test can check them against the data. */
export const PICK = {
  /** the prediction and the opening of the experiment: vector 16, strings of 4 and 8 */
  d: 16,
  short: 4,
  long: 8,
  longest: LENGTHS[LENGTHS.length - 1],
  small: 8,
  tiny: 4,
  big: 32,
} as const

/** The attention table the film and the text quote: vector 8, strings of 8, first test string, the row for output 3. */
export const ATT = { d: 8, n: 8, example: 0, row: 2 } as const
export const attRow = () => run(ATT.d, ATT.n, "attn").examples[ATT.example].attention![ATT.row]

function values() {
  const r = run(PICK.d, PICK.long, "plain")
  const first = r.perPosition[0]
  const last = r.perPosition[r.perPosition.length - 1]
  return {
    sixteen: String(PICK.d),
    short: String(PICK.short),
    long: String(PICK.long),
    small: String(PICK.small),
    tiny: String(PICK.tiny),
    att2: attRow()[1].toFixed(2),
    att3: attRow()[2].toFixed(2),
    att4: attRow()[3].toFixed(2),
    steps: String(META.steps),
    batch: String(META.batch),
    tests: String(META.nTest),
    good: fPct(GOOD),
    sizes: SIZES.join("、"),
    lengths: LENGTHS.join("、"),
    maxLen: String(PICK.longest),
    // vector 16, no look-back: 4, 8 and 16 digits
    plain16x4: acc(16, 4, "plain"),
    plain16x6: acc(16, 6, "plain"),
    plain16x8: acc(16, 8, "plain"),
    plain16x12: acc(16, 12, "plain"),
    plain16x16: acc(16, 16, "plain"),
    plain16x8exact: fPct(r.exactAcc),
    firstPos: fPct(first),
    lastPos: fPct(last),
    // the bigger vector holds more, still not everything
    plain32x6: acc(32, 6, "plain"),
    plain32x8: acc(32, 8, "plain"),
    plain32x16: acc(32, 16, "plain"),
    plain8x4: acc(8, 4, "plain"),
    plain8x6: acc(8, 6, "plain"),
    plain4x2: acc(4, 2, "plain"),
    plain4x4: acc(4, 4, "plain"),
    // with the look-back
    attn16x8: acc(16, 8, "attn"),
    attn8x16: acc(8, 16, "attn"),
    attn16x16: acc(16, 16, "attn"),
    attn32x16: acc(32, 16, "attn"),
    attn8x12: acc(8, 12, "attn"),
    attn4x4: acc(4, 4, "attn"),
    attn4x16: acc(4, 16, "attn"),
    // parameters, vector 16, strings of 8
    paramsPlain: String(run(16, 8, "plain").params),
    paramsAttn: String(run(16, 8, "attn").params),
    // the longest string copied at the bar, per size, no look-back
    best4: String(longestGood(4, "plain")),
    best8: String(longestGood(8, "plain")),
    best16: String(longestGood(16, "plain")),
    best32: String(longestGood(32, "plain")),
  } as const
}

let cache: ReturnType<typeof values> | null = null
export const s2sValues = () => (cache ??= values())
export type S2sKey = keyof ReturnType<typeof values>

export function s2sValue(k: S2sKey): string {
  const v = s2sValues()[k]
  if (v === undefined) throw new Error(`S2sNum: no number called ${k}`)
  return v
}

/** One number from this lesson's trained models, inline in the text. */
export function S2sNum({ k }: { k: S2sKey }) {
  return <span className="tabular">{s2sValue(k)}</span>
}
