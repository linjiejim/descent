import { bottomOfU, biasVarianceCurves } from "./BiasVarianceLab"
import { NOISE, NOISE_VAR, P_STOPS, TARGET_FEATURES, expectedAt, fitAt, getDesign, yourData } from "./regularization"
import { fErr, fLambda, fNorm } from "./regularizationPlots"

/*
 * Numbers the 「正则化与容量」 text quotes, from the same model as its experiments, so the prose cannot drift from
 * what the widgets show. <RegNum k="peakAvg" /> in the MDX. The film's numbers come from the same functions.
 */

/** The regularisation strength the text and the film show taming the peak. */
export const TAME_LAMBDA = 0.01
/** … and one that is too strong. */
export const BIG_LAMBDA = 1

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const d20 = getDesign(20)
  const d40 = getDesign(40)
  const y20 = yourData(20)
  const y40 = yourData(40)
  const at = (p: number, lambda = 0) => fitAt(d20, p, y20, lambda)
  const best = bottomOfU()
  const ex = (p: number, lambda = 0) => expectedAt(d20, p, lambda)
  // your data's own bottom of the U (below 20 features, no regularisation)
  const yours = P_STOPS.filter((p) => p < 20)
    .map((p) => at(p))
    .reduce((a, b) => (b.test < a.test ? b : a))
  const peakAvg = biasVarianceCurves().reduce((a, b) => (b.test > a.test ? b : a))
  cache = {
    n: "20",
    n2: "40",
    noise: String(NOISE),
    noiseVar: fErr(NOISE_VAR),
    truthFeatures: String(TARGET_FEATURES),
    // bias and variance, averaged over noise draws
    bestP: String(best.p),
    bestTest: fErr(best.test),
    bestBias: fErr(best.bias2),
    bestVar: fErr(best.variance),
    truthTest: fErr(ex(TARGET_FEATURES).test),
    truthBias: fErr(ex(TARGET_FEATURES).bias2),
    truthVar: fErr(ex(TARGET_FEATURES).variance),
    smallBias: fErr(ex(3).bias2),
    smallVar: fErr(ex(3).variance),
    peakAvgP: String(peakAvg.p),
    peakAvg: fErr(peakAvg.test),
    farAvg: fErr(ex(400).test),
    var19: fErr(ex(19).variance),
    var400: fErr(ex(400).variance),
    bias400: fErr(ex(400).bias2),
    // your data
    yourBestP: String(yours.p),
    yourBest: fErr(yours.test),
    yourPeak: fErr(at(20).test),
    yourPeakNorm: fNorm(at(20).norm2),
    yourFar: fErr(at(400).test),
    yourFarNorm: fNorm(at(400).norm2),
    // the prediction: 40 features, 20 points or 40
    at40n20: fErr(at(40).test),
    at40n40: fErr(fitAt(d40, 40, y40, 0).test),
    at8n20: fErr(at(8).test),
    at8n40: fErr(fitAt(d40, 8, y40, 0).test),
    // regularisation at the peak
    tameLambda: fLambda(TAME_LAMBDA),
    yourPeakTamed: fErr(at(20, TAME_LAMBDA).test),
    yourPeakTamedTrain: fErr(at(20, TAME_LAMBDA).train),
    yourPeakTamedNorm: fNorm(at(20, TAME_LAMBDA).norm2),
    bigLambda: fLambda(BIG_LAMBDA),
    yourPeakBig: fErr(at(20, BIG_LAMBDA).test),
    yourPeakBigTrain: fErr(at(20, BIG_LAMBDA).train),
    peakAvgTamed: fErr(ex(20, TAME_LAMBDA).test),
    farAvgTamed: fErr(ex(400, TAME_LAMBDA).test),
  }
  return cache
}

export type RegKey = keyof ReturnType<typeof values>

export function regValue(k: RegKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`RegNum: no number called ${k}`)
  return v
}

/** One number from this lesson's model, inline in the text. */
export function RegNum({ k }: { k: RegKey }) {
  return <span className="tabular">{regValue(k)}</span>
}
