/*
 * post-training/distillation: a student GPT learns next-character prediction on a few couplets, either from the
 * text alone (hard labels: the one character that really came next) or from a teacher's whole distribution over
 * the next character (soft labels). The teacher is the built-in small GPT of pretraining/train-gpt.
 * Widgets, scripts, film and tests share these functions.
 */
import { GPT, type GPTConfig } from "../../engine/gpt.ts"
import { softmaxRow } from "../../engine/ops.ts"
import { AdamW, clipGradNorm } from "../../engine/optim.ts"
import { rng, type Rng } from "../../engine/rng.ts"
import { noGrad } from "../../engine/tensor.ts"
import { coupletOf } from "../pretraining/train-gpt-core.ts"

export const STUDENT = { nLayer: 1, nHead: 2, nEmbd: 24, blockSize: 24 }
export const TOP_HAN = 8

/** The top Han characters and the remaining mass, without renormalizing. */
export function teacherAt(teacher: GPT, chars: readonly string[], context: string, n = TOP_HAN) {
  const ids = ["\n", ...Array.from(context)].map((c) => chars.indexOf(c))
  const p = distributions(teacher, ids, 1, ids.length).subarray((ids.length - 1) * chars.length)
  const of = (c: string) => p[chars.indexOf(c)]
  const top = chars.map((c, i) => [c, p[i]] as const).filter(([c]) => /\p{Script=Han}/u.test(c)).sort((a, b) => b[1] - a[1]).slice(0, n)
  return { top, of, rest: 1 - top.reduce((sum, [, prob]) => sum + prob, 0) }
}

export const COPY_SAMPLES = 100
export function copyRate(written: readonly (string | null)[], training: ReadonlySet<string>) {
  return written.filter((line) => line !== null && training.has(line)).length / written.length
}

export const STUDENT_STEPS = 600
export const STUDENT_LR = 0.01
export const STUDENT_BATCH = 8
/** couplets the students see */
export const STUDENT_DATA = [30, 100, 300] as const
export const STUDENT_SEEDS = [1, 2, 3] as const

/** A couplet with the newline before and after it: what one training window looks like. */
export function windowOf(id: (ch: string) => number, line: string): number[] {
  return ["\n", ...Array.from(line), "\n"].map(id)
}

/** probabilities after every position, [positions, V] */
export function distributions(model: GPT, x: ArrayLike<number>, B: number, T: number): Float32Array {
  const V = model.config.vocabSize
  const { logits } = noGrad(() => model.forward(x, B, T))
  const out = new Float32Array(B * T * V)
  for (let i = 0; i < B * T; i++) softmaxRow(logits.data, out, i * V, V)
  return out
}

export class StudentTrainer {
  step = 0
  readonly model: GPT
  private readonly windows: number[][]
  private readonly teacher: GPT | null
  private readonly r: Rng
  private readonly opt: AdamW

  /** `teacher` null = hard labels */
  constructor(config: Omit<GPTConfig, "vocabSize">, vocabSize: number, windows: number[][], teacher: GPT | null, seed: number) {
    this.model = new GPT({ ...config, vocabSize }, rng(seed))
    this.windows = windows
    this.teacher = teacher
    this.r = rng(100 + seed)
    this.opt = new AdamW(this.model.paramGroups(0.1), { lr: STUDENT_LR, beta1: 0.9, beta2: 0.99 })
  }

  trainStep(): number {
    const B = STUDENT_BATCH
    const T = this.windows[0].length - 1
    const x = new Int32Array(B * T)
    const y = new Int32Array(B * T)
    for (let b = 0; b < B; b++) {
      const w = this.windows[this.r.int(this.windows.length)]
      for (let t = 0; t < T; t++) {
        x[b * T + t] = w[t]
        y[b * T + t] = w[t + 1]
      }
    }
    const V = this.model.config.vocabSize
    const target = this.teacher ? distributions(this.teacher, x, B, T) : null
    this.opt.zeroGrad()
    const { logits } = this.model.forward(x, B, T)
    // cross-entropy against a target distribution q: loss = −Σ q·log p, gradient wrt the logits = p − q
    const p = new Float32Array(logits.size)
    const grad = new Float32Array(logits.size)
    let loss = 0
    for (let i = 0; i < B * T; i++) {
      softmaxRow(logits.data, p, i * V, V)
      for (let v = 0; v < V; v++) {
        const q = target ? target[i * V + v] : v === y[i] ? 1 : 0
        if (q > 0) loss -= q * Math.log(p[i * V + v] + 1e-30)
        grad[i * V + v] = (p[i * V + v] - q) / (B * T)
      }
    }
    logits.backward(grad)
    clipGradNorm(this.model.parameters(), 1)
    this.opt.step()
    this.step++
    return loss / (B * T)
  }
}

/** Mean −ln p(the character that really came next) over held-out couplets: the same ruler for every student. */
export function heldOutLoss(model: GPT, windows: readonly number[][]): number {
  const T = windows[0].length - 1
  const V = model.config.vocabSize
  let total = 0
  for (const w of windows) {
    const p = distributions(model, w.slice(0, T), 1, T)
    for (let t = 0; t < T; t++) total -= Math.log(p[t * V + w[t + 1]] + 1e-30)
  }
  return total / (windows.length * T)
}

/** Share of `n` couplets written from a new line that have the right shape. */
export function wellFormed(model: GPT, chars: readonly string[], n: number, seed: number): number {
  const r = rng(seed)
  const start = chars.indexOf("\n")
  let ok = 0
  for (let i = 0; i < n; i++) if (coupletOf(model.generate([start], 13, r).map((id) => chars[id]).join(""))) ok++
  return ok / n
}
