import { BASE_N, DATA_RECIPE, GD, GD_CURVATURE, GD_MARKS, GOALS, MAX_DEGREE, MORE_NEEDS, NEW_X, NOISE_FLOOR, SWEEP, evalPoly, fitOf, truth } from "./overfit"
import { fBar, fLoss, fSteps, fTimes } from "./overfit-format"

/*
 * The numbers the text of 「过拟合」 quotes, rendered from the experiments' own data and fits, so the prose can't
 * drift from what the experiments show. <OverfitNum k="bestTest" /> in the MDX; overfitValue for the tests.
 */

/** Where the 3rd-degree fit is read off outside the range the data covers (0…1). */
export const OUTSIDE_X = 1.2
const outside = evalPoly(SWEEP.best.coef, OUTSIDE_X)

const VALUES = {
  n: String(BASE_N),
  nNew: String(NEW_X.length),
  nMax: String(DATA_RECIPE.nMax),
  noise: String(DATA_RECIPE.noise),
  noiseVar: fLoss(DATA_RECIPE.noise ** 2),
  maxDegree: String(MAX_DEGREE),
  coefficients: String(MAX_DEGREE + 1),
  memTest: fLoss(SWEEP.memorized.test),
  bestDegree: String(SWEEP.best.degree),
  bestTrain: fLoss(SWEEP.best.train),
  bestTest: fLoss(SWEEP.best.test),
  times: fTimes(SWEEP.memorized.test / SWEEP.best.test),
  lineTrain: fLoss(SWEEP.line.train),
  lineTest: fLoss(SWEEP.line.test),
  bar: fBar(GOALS.good.bar),
  passing: SWEEP.passing.join("、"),
  moreNeeds: String(MORE_NEEDS ?? "—"),
  moreTrain: fLoss(SWEEP.memorizedMore.train),
  moreTest: fLoss(SWEEP.memorizedMore.test),
  floor: fLoss(NOISE_FLOOR.test),
  lr: String(GD.lr),
  gdBestSteps: String(GD_MARKS.best.steps),
  gdBestTest: fLoss(GD_MARKS.best.test),
  gdEnd: fSteps(GD.maxSteps),
  gdEndTest: fLoss(GD_MARKS.end.test),
  gdEndTrain: fLoss(GD_MARKS.end.train),
  curvMax: GD_CURVATURE.max.toFixed(2),
  curvMin: GD_CURVATURE.min.toPrecision(2),
  slowSteps: fSteps(Math.round(1 / (GD.lr * GD_CURVATURE.min) / 1e4) * 1e4),
  outsideX: String(OUTSIDE_X),
  outsideFit: outside.toFixed(2),
  outsideTruth: truth(OUTSIDE_X).toFixed(2),
  deg6Test: fLoss(fitOf(6, BASE_N).test),
} as const

export type OverfitKey = keyof typeof VALUES

export function overfitValue(k: OverfitKey): string {
  return VALUES[k]
}

export function OverfitNum({ k }: { k: OverfitKey }) {
  return <span className="tabular">{VALUES[k]}</span>
}
