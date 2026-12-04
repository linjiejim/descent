/**
 * The training loop for a character-level GPT, independent of where it runs: the worker drives it, tests and
 * benchmarks call it directly. Three random streams come from the one seed — weights, batches, samples — so
 * how often you ask for a sample never changes the loss curve.
 */
import { getBatch } from "./data.ts"
import { GPT, type GPTConfig } from "./gpt.ts"
import { AdamW, clipGradNorm } from "./optim.ts"
import { rng, type Rng } from "./rng.ts"
import type { SamplingOptions } from "./sampling.ts"
import { noGrad } from "./tensor.ts"
import { CharTokenizer } from "./tokenizer.ts"

export interface TrainConfig {
  batchSize: number
  /** AdamW learning rate, default 3e-3 */
  lr?: number
  /** default 0.1 on matrices and embeddings, 0 on biases and LayerNorm (nanoGPT's grouping) */
  weightDecay?: number
  /** default 0.9 */
  beta1?: number
  /** default 0.99 (nanoGPT's character-level setting) */
  beta2?: number
  /** clip the global gradient norm to this; default 1.0; 0 turns clipping off */
  gradClip?: number
  /** linear warmup over this many steps, default 0 */
  warmupSteps?: number
  /** share of the text held out for validation loss, default 0.1 */
  valFraction?: number
}

export interface TrainerSetup {
  /** model shape; vocabSize is taken from the text */
  model: Omit<GPTConfig, "vocabSize">
  train: TrainConfig
  text: string
  seed: number
}

export class GPTTrainer {
  readonly model: GPT
  readonly tokenizer: CharTokenizer
  readonly optimizer: AdamW
  readonly train: Required<TrainConfig>
  readonly trainData: Int32Array
  readonly valData: Int32Array
  step = 0
  lastLoss = NaN
  lastGradNorm = NaN
  private readonly batchRng: Rng
  private readonly sampleRng: Rng
  private readonly evalSeed: number
  private readonly params: ReturnType<GPT["parameters"]>

  constructor(setup: TrainerSetup) {
    const root = rng(setup.seed)
    const initRng = root.fork()
    this.batchRng = root.fork()
    this.sampleRng = root.fork()
    this.evalSeed = root.int(2 ** 31)
    this.tokenizer = CharTokenizer.fromText(setup.text)
    this.train = {
      lr: 3e-3,
      weightDecay: 0.1,
      beta1: 0.9,
      beta2: 0.99,
      gradClip: 1.0,
      warmupSteps: 0,
      valFraction: 0.1,
      ...setup.train,
    }
    const ids = Int32Array.from(this.tokenizer.encode(setup.text))
    const nVal = Math.floor(ids.length * this.train.valFraction)
    this.trainData = ids.subarray(0, ids.length - nVal)
    this.valData = ids.subarray(ids.length - nVal)
    this.model = new GPT({ ...setup.model, vocabSize: this.tokenizer.vocabSize }, initRng)
    const { lr, beta1, beta2, weightDecay } = this.train
    this.params = this.model.parameters()
    this.optimizer = new AdamW(this.model.paramGroups(weightDecay), { lr, beta1, beta2 })
  }

  /** One optimizer step on a fresh random batch; returns the batch loss (before the update). */
  trainStep(): number {
    const { batchSize: B, lr, warmupSteps, gradClip } = this.train
    const T = this.model.config.blockSize
    this.optimizer.lr = warmupSteps > 0 && this.step < warmupSteps ? (lr * (this.step + 1)) / warmupSteps : lr
    // #region train-step
    const { x, y } = getBatch(this.trainData, B, T, this.batchRng) // a batch of text windows
    const { loss } = this.model.forward(x, B, T, { targets: y }) // how wrong is the next-token guess
    this.optimizer.zeroGrad()
    loss!.backward() // gradient of the loss for every parameter
    if (gradClip > 0) this.lastGradNorm = clipGradNorm(this.params, gradClip) // cap the step size if the gradient spikes
    this.optimizer.step() // nudge every parameter downhill
    // #endregion
    this.step++
    this.lastLoss = loss!.item()
    return this.lastLoss
  }

  /** Mean loss on `nBatches` fixed validation batches (the same batches every call, so the numbers compare). */
  evaluate(nBatches = 4, split: "val" | "train" = "val"): number {
    const data = split === "val" && this.valData.length > this.model.config.blockSize + 1 ? this.valData : this.trainData
    const r = rng(this.evalSeed)
    const T = this.model.config.blockSize
    const B = this.train.batchSize
    let total = 0
    noGrad(() => {
      for (let i = 0; i < nBatches; i++) {
        const { x, y } = getBatch(data, B, T, r)
        total += this.model.forward(x, B, T, { targets: y }).loss!.item()
      }
    })
    return total / nBatches
  }

  /** Continue `prompt` (characters outside the vocabulary are dropped; empty prompt starts from a newline or the first token). */
  sample(prompt: string, maxNewTokens: number, opts: SamplingOptions = {}): string {
    let ids = this.tokenizer.encode(prompt, true)
    if (ids.length === 0) ids = [this.tokenizer.has("\n") ? this.tokenizer.encode("\n")[0] : 0]
    return this.tokenizer.decode(this.model.generate(ids, maxNewTokens, this.sampleRng, opts))
  }
}
