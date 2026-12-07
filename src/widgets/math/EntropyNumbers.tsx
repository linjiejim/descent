import { BITS_PER_NAT, FLOOR, FORECASTS, GOALS, RECORD, RECORD_DAYS, RECORD_SHARE, UNIFORM_SCORE, bits, entropy, fBits, fPct, recordScore, uniform } from "./entropy"

/*
 * Numbers the math/logs-entropy text quotes, computed from the same functions as the experiments and the film, so
 * the prose cannot drift from what the widgets show. <EntNum k="floor" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const sure = FORECASTS.sure
  cache = {
    // the guess before the first experiment
    thousand: fBits(bits(1 / 1000)),
    thousandRound: String(Math.round(bits(1 / 1000))),
    // the record and its floor
    days: String(RECORD_DAYS),
    sunDays: String(RECORD.sun),
    cloudDays: String(RECORD.cloud),
    rainDays: String(RECORD.rain),
    sunShare: fPct(RECORD_SHARE[0]),
    cloudShare: fPct(RECORD_SHARE[1]),
    rainShare: fPct(RECORD_SHARE[2]),
    floor: fBits(FLOOR),
    uniform: fBits(UNIFORM_SCORE),
    near: String(GOALS.near),
    // the prediction: 乙 says 90% sun every day, 丙 a third each
    sureSun: fPct(sure[0]),
    sureOther: fPct(sure[1]),
    sureSunBits: fBits(bits(sure[0])),
    sureOtherBits: fBits(bits(sure[1])),
    sureScore: fBits(recordScore(sure)),
    sureOtherDays: String(RECORD.cloud + RECORD.rain),
    // the film's forecaster
    filmScore: fBits(recordScore(FORECASTS.film)),
    // four outcomes alike
    four: fBits(entropy(uniform(4))),
    // 90% sunny, and it was
    skySunBits: fBits(bits(0.9)),
    // units
    natBits: fBits(BITS_PER_NAT),
  }
  return cache
}

export type EntKey = keyof ReturnType<typeof values>

export function entValue(k: EntKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`EntNum: no number called ${k}`)
  return v
}

/** One number from this lesson's arithmetic, inline in the text. */
export function EntNum({ k }: { k: EntKey }) {
  return <span className="tabular">{entValue(k)}</span>
}
