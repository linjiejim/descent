import { DEFAULT_LR, DEMO_LR, GOALS, LANDSCAPE, PREDICT_FACTOR, STARTS, sliderValues, stepsToReach } from "./descent"
import { f3, fLoss, fLr } from "./format"
import { oneStep } from "./OneStepLab"

/*
 * Numbers the lesson text quotes, rendered from the same data and engine as the experiments, so the prose cannot
 * drift from what the widgets show. <GdNum k="threshold" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const { r, after } = oneStep()
  const L = LANDSCAPE
  const big = DEFAULT_LR * PREDICT_FACTOR
  const half = DEFAULT_LR * (PREDICT_FACTOR / 2)
  const a = STARTS.A
  const fastest = fastestFromA()
  cache = {
    // the step-through
    demoLr: fLr(DEMO_LR),
    aW: plain(a.w),
    aB: plain(a.b),
    aLoss: fLoss(r.loss),
    aGw: f3(r.gw),
    aGb: f3(r.gb),
    stepW: f3(r.nextW),
    stepB: f3(r.nextB),
    stepLoss: fLoss(after.loss),
    // the landscape
    steep: sig3(L.steep),
    flat: sig3(L.flat),
    ratio: String(Math.round(L.ratio)),
    overshoot: fLr(L.overshoot),
    threshold: fLr(L.threshold),
    bestLr: fLr(L.bestLr),
    bestRate: L.bestRate.toFixed(3),
    bestLoss: fLoss(L.minLoss),
    flatAtThreshold: (1 - L.threshold * L.flat).toFixed(3),
    // the prediction
    defaultLr: fLr(DEFAULT_LR),
    factor: String(PREDICT_FACTOR),
    bigLr: fLr(big),
    bigSteepFactor: plain(Number((1 - big * L.steep).toPrecision(3))),
    halfFactor: String(PREDICT_FACTOR / 2),
    halfLr: fLr(half),
    quickLoss: fLoss(GOALS.quick.loss),
    stepsDefault: String(stepsToReach(a.w, a.b, DEFAULT_LR, GOALS.quick.loss, 2000)),
    stepsHalf: String(stepsToReach(a.w, a.b, half, GOALS.quick.loss, 2000)),
    // the goals
    quickSteps: String(GOALS.quick.steps),
    fastSteps: String(GOALS.fast.steps),
    fastLoss: fLoss(GOALS.fast.loss),
    fastestLr: fLr(fastest.lr),
    fastestSteps: String(fastest.steps),
  }
  return cache
}

/** A short number as typed, with a real minus sign: −1, 3.5. */
const plain = (v: number) => String(v).replace("-", "−")

/**
 * The fixed learning rate on the slider that reaches goal 3's bar from A in the fewest steps. Only the band between
 * 0.85 × the best rate and the threshold is searched (about 25 slider positions, a few ms): the tests check over the
 * whole slider that nothing outside it is faster.
 */
export function fastestFromA(): { lr: number; steps: number } {
  let best = { lr: LANDSCAPE.bestLr, steps: Infinity }
  for (const lr of sliderValues().filter((v) => v >= 0.85 * LANDSCAPE.bestLr && v < LANDSCAPE.threshold)) {
    const steps = stepsToReach(STARTS.A.w, STARTS.A.b, lr, GOALS.fast.loss, 200)
    if (steps < best.steps) best = { lr, steps }
  }
  return best
}

const sig3 = (v: number) => (v >= 1 ? v.toFixed(2) : v.toPrecision(3))

export type GdKey = keyof ReturnType<typeof values>

export function gdValue(k: GdKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`GdNum: no number called ${k}`)
  return v
}

/** One number from this lesson's data, inline in the text. */
export function GdNum({ k }: { k: GdKey }) {
  return <span className="tabular">{gdValue(k)}</span>
}
