import { BEST, N } from "./descent"
import { f3, fLoss } from "./format"
import { FLAT, MIN_ABS, MIN_SQUARE, Y_MEAN, filmOutlier, meanSqError } from "./loss"

/*
 * Numbers the 「损失」 text quotes, rendered from the same data as its experiments, so the prose cannot drift from
 * what the widgets show. <LossNum k="minSquare" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const film = filmOutlier()
  cache = {
    n: String(N),
    minSquare: fLoss(MIN_SQUARE),
    /** the film says it to three decimals */
    minSquare3: MIN_SQUARE.toFixed(3),
    bestW: f3(BEST.w),
    bestB: f3(BEST.b),
    minAbs3: MIN_ABS.toFixed(3),
    flatB: Y_MEAN.toFixed(2),
    flatLoss: fLoss(meanSqError(FLAT.w, FLAT.b)),
    // the film's far point
    filmSquareShare: String(Math.round(film.squareShare)),
    filmAbsShare: film.absShare.toFixed(1),
  }
  return cache
}

export type LossKey = keyof ReturnType<typeof values>

export function lossValue(k: LossKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`LossNum: no number called ${k}`)
  return v
}

/** One number from this lesson's data, inline in the text. */
export function LossNum({ k }: { k: LossKey }) {
  return <span className="tabular">{lossValue(k)}</span>
}
