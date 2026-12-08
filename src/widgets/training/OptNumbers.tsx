import { LANDSCAPE } from "@/widgets/fit/descent"
import { f3, fLoss, fLr } from "@/widgets/fit/format"
import {
  adamDefaultFastest,
  BAR,
  DECAY,
  DEFAULTS,
  FILM_SETTINGS,
  gdFastest,
  MOMENTUM_THEORY,
  momentumGoal,
  decayRun,
  fEnd,
  firstStep,
  momentumLimit,
  optimize,
  terminalFactor,
} from "./optimizers"

/*
 * Numbers the lesson text quotes, rendered from the same runs the experiments make, so the prose cannot drift from
 * what the widgets show. <OptNum k="gdFastSteps" /> in the MDX.
 */

/** The quiz's 「梯度一向很小」: σ at which the L2 curve shrinks faster than AdamW's (the tests check it). */
export const SMALL_SIGMA = 0.1

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const pred = optimize(DEFAULTS)
  const predGd = optimize({ ...DEFAULTS, method: "gd" })
  const gd01 = optimize(FILM_SETTINGS.gd01)
  const adam01 = optimize(FILM_SETTINGS.adam01)
  const gdStep = firstStep(gd01)!
  const adamStep = firstStep(adam01)!
  const at = gd01.points[0]
  const theory = optimize({ method: "momentum", lr: MOMENTUM_THEORY.lr, beta: MOMENTUM_THEORY.beta })
  const end = (sigma: number, mode: "l2" | "decoupled") => f3(decayRun(sigma, mode)[DECAY.steps])
  cache = {
    // the valley
    bar: fLoss(BAR),
    minLoss: fLoss(LANDSCAPE.minLoss),
    threshold: fLr(LANDSCAPE.threshold),
    gdFastSteps: String(gdFastest().steps),
    gdFastLr: fLr(gdFastest().lr),
    momentumGoal: String(momentumGoal()),
    // the prediction
    predLr: fLr(DEFAULTS.lr),
    predBeta: DEFAULTS.beta.toFixed(1),
    predFactor: String(Math.round(terminalFactor(DEFAULTS.beta))),
    predEff: fLr(DEFAULTS.lr * terminalFactor(DEFAULTS.beta)),
    predMom: String(pred.settled),
    predMomFirst: String(pred.points.findIndex((p) => p.loss < BAR)),
    predGd: String(predGd.settled),
    predLimit: fLr(momentumLimit(DEFAULTS.beta)),
    // momentum, in theory
    theoryLr: fLr(MOMENTUM_THEORY.lr),
    theoryBeta: MOMENTUM_THEORY.beta.toFixed(3),
    theoryRate: MOMENTUM_THEORY.rate.toFixed(3),
    theorySteps: String(theory.settled),
    gdRate: LANDSCAPE.bestRate.toFixed(3),
    // the film's momentum example
    momLr: fLr(FILM_SETTINGS.mom.lr),
    momBeta: String(FILM_SETTINGS.mom.beta),
    momSteps: String(optimize(FILM_SETTINGS.mom).settled),
    gd01Steps: String(gd01.settled),
    // Adam's first step against gradient descent's, both at 0.1
    stepLr: fLr(FILM_SETTINGS.gd01.lr),
    gradW: f3(at.gw),
    gradB: f3(at.gb),
    gradRatio: (Math.abs(at.gw) / Math.abs(at.gb)).toFixed(1),
    gdStepW: f3(gdStep.dw),
    gdStepB: f3(gdStep.db),
    adamStepW: f3(adamStep.dw),
    adamStepB: f3(adamStep.db),
    // Adam with the paper's defaults
    adamFastSteps: String(adamDefaultFastest().steps),
    adamFastLr: fLr(adamDefaultFastest().lr),
    // weight decay
    decayLr: String(DECAY.lr),
    decayWd: String(DECAY.wd),
    decaySteps: String(DECAY.steps),
    decayShrink: (1 - DECAY.lr * DECAY.wd).toFixed(3),
    bigSigma: String(DECAY.sigma.initial),
    bigL2: end(DECAY.sigma.initial, "l2"),
    bigW: end(DECAY.sigma.initial, "decoupled"),
    smallSigma: String(SMALL_SIGMA),
    smallL2: fEnd(decayRun(SMALL_SIGMA, "l2")[DECAY.steps]),
  }
  return cache
}

export type OptKey = keyof ReturnType<typeof values>

export function optValue(k: OptKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`OptNum: no number called ${k}`)
  return v
}

/** One number from this lesson's runs, inline in the text. */
export function OptNum({ k }: { k: OptKey }) {
  return <span className="tabular">{optValue(k)}</span>
}
