import { EXAMPLE, LR, PARAM_COUNT, f2, f3, forkShares, nudge, nudgePasses, openAt, runBackprop, weightMultiplies, zeroParams } from "./backprop"
import { paramName, plain } from "./BackpropNet"
import { fmtSmall } from "./NudgeLab"

/*
 * Numbers the lesson text quotes, rendered from the same run as the experiments, so the prose cannot drift from
 * what the widgets show. <BpNum k="lossAfter" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const r = runBackprop(EXAMPLE)
  const f = r.forward
  const fork1 = forkShares(r, 1)
  const fork2 = forkShares(r, 2)
  const zeros = zeroParams(r)
  const small = nudge("a1", 0.01)
  const big = nudge("a1", 1)
  const m = weightMultiplies()
  cache = {
    x: plain(f.x),
    y: plain(f.y),
    yhat: f3(f.yhat),
    loss: f3(f.loss),
    zh2: f3(f.z.h2),
    gYhat: f3(r.grads.yhat),
    gh1: f3(r.grads.out.h1),
    gh2: f3(r.grads.out.h2),
    fork1a: f3(fork1.fromG1),
    fork1b: f3(fork1.fromG2),
    fork2a: f3(fork2.fromG1),
    fork2b: f3(fork2.fromG2),
    lr: String(LR),
    yhatAfter: f3(r.after.yhat),
    lossAfter: f3(r.after.loss),
    params: String(PARAM_COUNT),
    passes: String(nudgePasses(PARAM_COUNT)),
    zeroCount: String(zeros.length),
    zeroNames: zeros.map(paramName).join("、"),
    c2Open: f2(openAt(r, "h2")),
    ga1: f3(r.grads.params.a1),
    smallBy: plain(small.by),
    smallPredicted: fmtSmall(small.predicted),
    smallActual: fmtSmall(small.actual),
    bigBy: plain(big.by),
    bigPredicted: f3(big.predicted),
    bigActual: f3(big.actual),
    mulForward: String(m.forward),
    mulBackward: String(m.backward),
    mulRatio: String((m.forward + m.backward) / m.forward),
  }
  return cache
}

/** The value as the lesson text shows it. Throws on an unknown key, so a typo fails the tests. */
export function bpValue(k: string): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`BpNum: no number "${k}"`)
  return v
}

export function BpNum({ k }: { k: string }) {
  return <span className="tabular">{bpValue(k)}</span>
}
