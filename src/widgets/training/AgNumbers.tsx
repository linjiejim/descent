import { NEURON, fork, lossAt, machineGrad, nudged, relError, runAutograd } from "./autograd"
import { fv, pow10, sci } from "./format"
import { sameDigits } from "./AutogradNudgeLab"

/*
 * Numbers the lesson text quotes, rendered from the same engine run as the experiments, so the prose cannot drift
 * from what the widgets show. <AgNum k="gradW" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const pow = runAutograd("pow")
  const mul = runAutograd("mul")
  const n = pow.node
  // the whole power of ten (the slider's steps) where the nudged estimate of w's gradient comes closest; ties go to the larger h
  let bestK = -1
  for (let k = -1; k >= -15; k--) if (relError("w", 10 ** k) < relError("w", 10 ** bestK)) bestK = k
  // 小测一：z 增大 0.001（把 b 加 0.001，z 就加 0.001），损失减少多少
  const zDrop = lossAt(NEURON) - lossAt({ ...NEURON, b: NEURON.b + 0.001 })
  const f = fork()
  cache = {
    x: fv(NEURON.x),
    w: fv(NEURON.w),
    b: fv(NEURON.b),
    y: fv(NEURON.y),
    wx: fv(n.wx.data),
    z: fv(n.z.data),
    yhat: fv(n.yhat.data),
    e: fv(n.e.data),
    L: fv(n.L.data),
    twoE: fv(2 * n.e.data),
    tanhLocal: fv(1 - n.yhat.data ** 2),
    gradE: fv(n.e.grad),
    gradEmul: fv(mul.node.e.grad),
    gradZ: fv(n.z.grad),
    gradB: fv(n.b.grad),
    gradW: fv(n.w.grad),
    gradX: fv(n.x.grad),
    // 小测一：z 挪 0.001，损失大约变化多少
    zStep: "0.001",
    zDropLinear: (Math.abs(n.z.grad) * 0.001).toFixed(6),
    zDrop: zDrop.toFixed(6),
    // 挪一点点
    h3: pow10(-3),
    nudgeW3: fv(nudged("w", 1e-3)),
    err1: sci(relError("w", 1e-1)),
    err3: sci(relError("w", 1e-3)),
    bestK: pow10(bestK),
    bestDigits: String(sameDigits(nudged("w", 10 ** bestK), machineGrad("w"))),
    err15: sci(relError("w", 1e-15)),
    // 片子里的分叉
    forkA: fv(f.a),
    forkGrad: fv(f.grad),
  }
  return cache
}

/** The text of one number, for tests and the film. */
export function agValue(k: string): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`AgNum: no number "${k}"`)
  return v
}

export function AgNum({ k }: { k: string }) {
  return <span className="tabular">{agValue(k)}</span>
}
