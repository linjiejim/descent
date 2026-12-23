/*
 * post-training/lora: the same fine-tuning task as sft-core, with the pretrained matrices frozen. For each matrix
 * of the blocks two small ones are trained, B (out × r) and A (r × in); the model runs with W = W₀ + B·A.
 * The three new rows of the token table (the template tokens) are trained as they are. Every other number is frozen.
 * rank 0 means ordinary fine-tuning of everything, so that both go through one set of functions.
 */
import type { GPT } from "../../engine/gpt.ts"
import { crossEntropy, takeRows } from "../../engine/ops.ts"
import { AdamW, clipGradNorm } from "../../engine/optim.ts"
import { rng, type Rng } from "../../engine/rng.ts"
import { param, type Tensor } from "../../engine/tensor.ts"
import { BATCH, SEED, SPECIAL, examples, makeBatch, type Task } from "./sft-core.ts"

export const RANKS = [1, 2, 4, 8] as const
/** 0 = everything is trained */
export const CHOICES = [...RANKS, 0] as const
export const LORA_STEPS = 400
/** the same for every choice, full training included, so only what may change differs */
export const LORA_LR = 0.01
export const LORA_DATA = 913
export const LORA_SEEDS = [1, 2, 3] as const
/** the matrix the page draws: the attention output of the first block, 32 × 32 */
export const SHOWN = "transformer.h.0.attn.c_proj.weight"

/** The matrices LoRA adds to: every two-dimensional one inside the blocks. */
export const adapted = (model: GPT) => [...model.params].filter(([name, t]) => name.includes(".h.") && t.shape.length === 2)

export const factorCount = (rows: number, cols: number, rank: number) => rank * (rows + cols)

/** How many numbers training may change. */
export function trainable(model: GPT, rank: number): number {
  if (!rank) return model.numParams()
  const width = model.config.nEmbd
  return adapted(model).reduce((sum, [, t]) => sum + factorCount(t.shape[0], t.shape[1], rank), 0) + SPECIAL.length * width
}

interface Pair {
  W: Tensor
  frozen: Float32Array
  B: Tensor
  A: Tensor
}

export class LoraTrainer {
  step = 0
  readonly model: GPT
  readonly rank: number
  private readonly task: Task
  private readonly lines: string[]
  private readonly r: Rng
  private readonly pairs: Pair[]
  private readonly rows: Tensor
  private readonly opt: AdamW
  private readonly trained: Tensor[]

  constructor(task: Task, model: GPT, rank: number, seed = SEED) {
    this.task = task
    this.model = model
    this.rank = rank
    this.lines = examples(task, LORA_DATA)
    this.r = rng(seed)
    const init = rng(100 + seed)
    const C = model.config.nEmbd
    this.pairs = (rank ? adapted(model) : []).map(([, W]) => {
      const [out, inn] = W.shape
      return {
        W,
        frozen: Float32Array.from(W.data),
        // B starts at zero, so training starts from exactly the pretrained model
        B: param(new Float32Array(out * rank), [out, rank]),
        A: param(Float32Array.from({ length: rank * inn }, () => init.normal(0, 0.02)), [rank, inn]),
      }
    })
    const from = (model.config.vocabSize - SPECIAL.length) * C
    this.rows = param(model.wte.data.slice(from), [SPECIAL.length, C])
    this.trained = rank ? [...this.pairs.flatMap((p) => [p.B, p.A]), this.rows] : model.parameters()
    this.opt = new AdamW(rank ? this.trained : model.paramGroups(0), { lr: LORA_LR, beta1: 0.9, beta2: 0.99, weightDecay: 0 })
  }

  /** W = W₀ + B·A in every adapted matrix. */
  private merge() {
    for (const { W, frozen, B, A } of this.pairs) addLowRank(W.data, frozen, B.data, A.data, W.shape[0], W.shape[1], this.rank)
  }

  trainStep(): number {
    const { x, T, rows, y } = makeBatch(this.task, this.lines, BATCH, this.r)
    this.merge()
    for (const p of this.model.parameters()) p.zeroGrad()
    const { logits } = this.model.forward(x, BATCH, T)
    const loss = crossEntropy(takeRows(logits, rows), y)
    this.opt.zeroGrad()
    loss.backward()
    const C = this.model.config.nEmbd
    const from = (this.model.config.vocabSize - SPECIAL.length) * C
    if (this.rank) {
      // chain rule: ∂L/∂B = (∂L/∂W)·Aᵀ and ∂L/∂A = Bᵀ·(∂L/∂W)
      for (const { W, B, A } of this.pairs) {
        const [out, inn] = W.shape
        const G = W.grad!
        const gB = B.g()
        const gA = A.g()
        for (let o = 0; o < out; o++)
          for (let i = 0; i < inn; i++) {
            const g = G[o * inn + i]
            for (let q = 0; q < this.rank; q++) {
              gB[o * this.rank + q] += g * A.data[q * inn + i]
              gA[q * inn + i] += B.data[o * this.rank + q] * g
            }
          }
      }
      this.rows.g().set(this.model.wte.grad!.subarray(from))
    }
    clipGradNorm(this.trained, 1)
    this.opt.step()
    if (this.rank) this.model.wte.data.set(this.rows.data, from)
    this.step++
    this.merge() // the model as it now is: ask() reads it
    return loss.item()
  }

  /** B and A of one adapted matrix, for the picture; null when everything is trained. */
  factors(name: string): { B: Float32Array; A: Float32Array; out: number; in: number } | null {
    const W = this.model.params.get(name)!
    const p = this.pairs.find((q) => q.W === W)
    return p ? { B: Float32Array.from(p.B.data), A: Float32Array.from(p.A.data), out: W.shape[0], in: W.shape[1] } : null
  }
}

/** target = base + B·A, with B out × r and A r × in, all row-major. */
export function addLowRank(target: Float32Array, base: ArrayLike<number>, B: ArrayLike<number>, A: ArrayLike<number>, out: number, inn: number, r: number) {
  for (let o = 0; o < out; o++)
    for (let i = 0; i < inn; i++) {
      let s = base[o * inn + i]
      for (let q = 0; q < r; q++) s += B[o * r + q] * A[q * inn + i]
      target[o * inn + i] = s
    }
}
