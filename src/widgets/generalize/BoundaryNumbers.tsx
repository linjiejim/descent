import { BEST_LINE, LEVEL_GAP, LONG_RUN, PLANE_RANGE, PLANE_START, TRAIN, classifier, dataset, fitOf, liftFit, type DatasetId, type FeatureSetId } from "./boundary"
import { f2, fLoss, pct } from "./boundary-format"

/*
 * Numbers the 「决策边界与特征」 text quotes, rendered from the same trained weights and functions as its experiments,
 * so the prose cannot drift from what the widgets show. <DbNum k="ringLin" /> in the MDX.
 */

/** The level-plane heights the first experiment's slider can reach that separate every point. */
export function levelSliderRange(): { lo: number; hi: number } {
  const { min, max, step } = PLANE_RANGE.c
  const ok: number[] = []
  for (let i = 0; min + i * step <= max + 1e-9; i++) {
    const c = Math.round((min + i * step) * 100) / 100
    if (liftFit({ c, k: 0 }).right === dataset("circles").points.length) ok.push(c)
  }
  return { lo: Math.min(...ok), hi: Math.max(...ok) }
}

const acc = (d: DatasetId, f: FeatureSetId) => fitOf(classifier(d, f)).accuracy

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const n = dataset("circles").points.length
  const level = levelSliderRange()
  const spiralCubic = fitOf(classifier("spirals", "cubic"))
  cache = {
    n: String(n),
    // the first experiment
    startC: f2(PLANE_START.c),
    startAcc: pct(liftFit(PLANE_START).accuracy),
    gapLow: f2(LEVEL_GAP.low),
    gapHigh: f2(LEVEL_GAP.high),
    levelLo: f2(level.lo),
    levelHi: f2(level.hi),
    // the trained models, on their 200 training points
    ringLin: pct(acc("circles", "linear")),
    ringQuad: pct(acc("circles", "quad")),
    ringRadius: pct(acc("circles", "radius")),
    moonsLin: pct(acc("moons", "linear")),
    moonsQuad: pct(acc("moons", "quad")),
    moonsCubic: pct(acc("moons", "cubic")),
    moonsCubicWrong: String(fitOf(classifier("moons", "cubic")).n - fitOf(classifier("moons", "cubic")).right),
    spiralLin: pct(acc("spirals", "linear")),
    spiralQuad: pct(acc("spirals", "quad")),
    spiralCubic: pct(spiralCubic.accuracy),
    spiralCubicWrong: String(spiralCubic.n - spiralCubic.right),
    spiralFeat: pct(acc("spirals", "spiral")),
    spiralLossLin: fLoss(fitOf(classifier("spirals", "linear")).loss),
    spiralLossQuad: fLoss(fitOf(classifier("spirals", "quad")).loss),
    // the best any straight line can do on the ring
    bestLineRight: String(BEST_LINE.circles),
    bestLine: pct(BEST_LINE.circles / n),
    // training
    steps: String(TRAIN.steps),
    longSteps: String(LONG_RUN.steps),
    longAcc: pct(LONG_RUN.accuracy),
    lr: String(TRAIN.lr),
  }
  return cache
}

export type DbKey = keyof ReturnType<typeof values>

export function dbValue(k: DbKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`DbNum: no number "${k}"`)
  return v
}

/** One number in the lesson text. */
export function DbNum({ k }: { k: DbKey }) {
  return <span className="tabular">{dbValue(k)}</span>
}
