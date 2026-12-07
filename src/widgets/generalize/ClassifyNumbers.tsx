import { FAR, LN3, N, POINTS, PREDICT_SCALE, demoIndex, lossOf, model, nearestDistance, readPoint, readSet, train, worstIndex } from "./classification"
import { className, fAcc, fCE, fP, fPExact, fScore } from "./classification-format"

/*
 * Numbers the 「从数字到类别」 text quotes, rendered from the same data and the same trained classifier as its
 * experiments, so the prose cannot drift from what the widgets show. <ClsNum k="loss" /> in the MDX.
 */

let cache: Record<string, string> | null = null

/** The training step (and its count) where the most points were right, the first time it happened. */
export function bestDuringTraining() {
  const { correct } = train()
  const most = Math.max(...correct)
  return { step: correct.indexOf(most), correct: most }
}

function values(): Record<string, string> {
  if (cache) return cache
  const m = model()
  const set = readSet(m)
  const d = POINTS[demoIndex(m)]
  const dr = readPoint(m, d.x, d.y)
  const w = POINTS[worstIndex(m)]
  const wr = readPoint(m, w.x, w.y)
  const far = readPoint(m, FAR.x, FAR.y)
  const [, second, third] = [0, 1, 2].sort((a, b) => far.scores[b] - far.scores[a])
  const atPredict = readSet(m, PREDICT_SCALE)
  const at10 = readSet(m, 10)
  const peak = bestDuringTraining()
  cache = {
    n: String(N),
    correct: String(set.correct),
    wrong: String(N - set.correct),
    acc: fAcc(set.correct),
    loss: fCE(set.loss),
    ln3: fCE(LN3),
    // the example point
    demoX: fScore(d.x),
    demoY: fScore(d.y),
    demoClass: className(d.label),
    demoSA: fScore(dr.scores[0]),
    demoSB: fScore(dr.scores[1]),
    demoSC: fScore(dr.scores[2]),
    demoEA: Math.exp(dr.scores[0]).toFixed(3),
    demoEB: Math.exp(dr.scores[1]).toFixed(3),
    demoEC: Math.exp(dr.scores[2]).toFixed(3),
    demoESum: dr.scores.reduce((a, s) => a + Math.exp(s), 0).toFixed(3),
    demoPA: fP(dr.probs[0]),
    demoPB: fP(dr.probs[1]),
    demoPC: fP(dr.probs[2]),
    demoLoss: fCE(lossOf(dr.scores, d.label)),
    // the point it gets most confidently wrong
    worstX: fScore(w.x),
    worstY: fScore(w.y),
    worstClass: className(w.label),
    worstPickClass: className(wr.pick),
    worstP: fP(wr.probs[w.label]),
    worstPick: fP(wr.probs[wr.pick]),
    worstLoss: fCE(lossOf(wr.scores, w.label)),
    // the far corner
    farX: fScore(FAR.x),
    farY: fScore(FAR.y),
    farNear: nearestDistance(FAR.x, FAR.y).toFixed(1),
    farClass: className(far.pick),
    // 1 − p as the sum of the other two, so the subtraction loses nothing
    farGap: fPExact(far.probs[second] + far.probs[third]),
    farScore: fScore(far.scores[far.pick]),
    farDiff2: fScore(far.scores[far.pick] - far.scores[second]),
    farDiff3: fScore(far.scores[far.pick] - far.scores[third]),
    // the second experiment
    predictScale: String(PREDICT_SCALE),
    predictLoss: fCE(atPredict.loss),
    predictShare: `${Math.round(atPredict.wrongShare * 100)}%`,
    loss10: fCE(at10.loss),
    // accuracy against the loss
    peakStep: String(peak.step),
    peakCorrect: String(peak.correct),
  }
  return cache
}

export type ClsKey = keyof ReturnType<typeof values>

export function clsValue(k: ClsKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`ClsNum: no number called ${k}`)
  return v
}

/** One number from this lesson's data and classifier, inline in the text. */
export function ClsNum({ k }: { k: ClsKey }) {
  return <span className="tabular">{clsValue(k)}</span>
}
