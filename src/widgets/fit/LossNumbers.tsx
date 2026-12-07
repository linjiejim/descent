import { BEST, N } from "./descent"
import { f3, fLoss } from "./format"
import { ABS_FINAL, ABS_MEETS, ABS_PIVOT, ABS_RATE, ABS_SETTLES, BEST_ABS, FLAT, LOSS_GOALS, MIN_ABS, MIN_SQUARE, NEAREST, OUTLIER, SQUARE_FINAL, SQUARE_RATE, START, THROUGH_TWO, Y_MEAN, filmOutlier, meanSqError, outlierFits } from "./loss"

/*
 * Numbers the 「损失」 text quotes, rendered from the same data as its experiments, so the prose cannot drift from
 * what the widgets show. <LossNum k="minSquare" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const start = outlierFits(0)
  const film = filmOutlier()
  cache = {
    n: String(N),
    // the first experiment
    startW: plain(START.w),
    startB: plain(START.b),
    startLoss: fLoss(meanSqError(START.w, START.b)),
    minSquare: fLoss(MIN_SQUARE),
    /** the film says it to three decimals */
    minSquare3: MIN_SQUARE.toFixed(3),
    bestW: f3(BEST.w),
    bestB: f3(BEST.b),
    nearest: f3(NEAREST),
    throughTwo: fLoss(THROUGH_TWO.loss),
    minAbs: fLoss(MIN_ABS),
    absW: f3(BEST_ABS.w),
    absB: f3(BEST_ABS.b),
    flatB: Y_MEAN.toFixed(2),
    flatLoss: fLoss(meanSqError(FLAT.w, FLAT.b)),
    bottomBar: fLoss(LOSS_GOALS.bottom),
    // the second experiment
    dropMax: String(OUTLIER.max),
    squareW0: f3(start.square.w),
    squareWMax: f3(SQUARE_FINAL.w),
    absW0: f3(start.abs.w),
    absWStop: f3(ABS_FINAL.w),
    absSettles: ABS_SETTLES.toFixed(2),
    /** before it stops: the slope change per unit of drop, and the points (counted from the left, from 1) */
    absRate: f3(ABS_RATE),
    squareRate: f3(SQUARE_RATE),
    absPivotNo: String(ABS_PIVOT + 1),
    absMeetsNo: String(ABS_MEETS + 1),
    // the film's far point
    filmSquareShare: String(Math.round(film.squareShare)),
    filmAbsShare: film.absShare.toFixed(1),
  }
  return cache
}

/** A short number as typed, with a real minus sign: −1, 3.5. */
const plain = (v: number) => String(v).replace("-", "−")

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
