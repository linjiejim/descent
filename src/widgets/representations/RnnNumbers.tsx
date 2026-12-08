import { FAR, PREDICT_G, GOALS, HOLD_WINDOW, EXPLODE_FROM, VANISH_UPTO, NEAR, PARAMS, N_EMBED, N_HIDDEN, SEQ_LEN, analyze, fG, fRemain, perStep } from "./rnn"

/*
 * Numbers the lesson text quotes, rendered from the same functions as the experiment and the film, so the prose cannot
 * drift from what the widget shows. <Rn k="params" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const a = analyze(PREDICT_G)
  const BIG_G = 1.6
  cache = {
    params: String(PARAMS),
    paramsW: String(N_HIDDEN * N_HIDDEN),
    paramsU: String(N_HIDDEN * N_EMBED),
    hidden: String(N_HIDDEN),
    embed: String(N_EMBED),
    len: String(SEQ_LEN),
    near: String(NEAR),
    far: String(FAR),
    // the prediction: g = 1
    predictG: fG(PREDICT_G),
    predictFar: fRemain(a.grad[FAR]),
    predictNear: fRemain(a.grad[NEAR]),
    predictStep: perStep(a, FAR).toFixed(2),
    predictStepFine: perStep(a, FAR).toFixed(3),
    predictKeptFar: fRemain(a.kept[FAR]),
    // the last quiz: a g past the line
    bigG: fG(BIG_G),
    bigKept: fRemain(analyze(BIG_G).kept[FAR]),
    bigGrad: fRemain(analyze(BIG_G).grad[FAR]),
    // the goals
    vanishAt: `${GOALS.vanish * 100}%`,
    vanishUpto: fG(VANISH_UPTO ?? 0),
    explodeAt: String(GOALS.explode),
    explodeFrom: fG(EXPLODE_FROM ?? 0),
    holdLo: fG(HOLD_WINDOW.lo),
    holdHi: fG(HOLD_WINDOW.hi),
  }
  return cache
}

export const rnnValue = (k: string): string => {
  const v = values()[k]
  if (v === undefined) throw new Error(`no such number: ${k}`)
  return v
}

export function Rn({ k }: { k: string }) {
  return <span className="tabular">{rnnValue(k)}</span>
}
