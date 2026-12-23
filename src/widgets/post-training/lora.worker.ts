/*
 * The training of post-training/lora off the main thread: one choice of rank, then the verdict and the two small
 * matrices of the drawn layer (or, when everything is trained, how that matrix changed).
 */
import { judge, makeTask, startModel, type Judged } from "./sft-core.ts"
import { LORA_STEPS, LoraTrainer, SHOWN } from "./lora-core.ts"
import type { PackedGPT } from "../pretraining/train-gpt-pack.ts"
import type { Shown } from "./lora-view.tsx"

export interface LoraStart {
  base: PackedGPT
  corpus: string
  rank: number
}

export type LoraEvent = { type: "loss"; step: number; loss: number } | { type: "done"; judged: Judged; shown: Shown }

const scope = self as unknown as {
  postMessage(message: LoraEvent): void
  onmessage: ((e: MessageEvent<LoraStart>) => void) | null
}

scope.onmessage = (e) => {
  const { base, corpus, rank } = e.data
  const task = makeTask(base.chars, corpus)
  const model = startModel(base, task)
  const before = Float32Array.from(model.params.get(SHOWN)!.data)
  const trainer = new LoraTrainer(task, model, rank)
  while (trainer.step < LORA_STEPS) {
    const loss = trainer.trainStep()
    scope.postMessage({ type: "loss", step: trainer.step, loss })
  }
  const f = trainer.factors(SHOWN)
  const shown: Shown = f ? { B: Array.from(f.B), A: Array.from(f.A) } : { delta: Array.from(model.params.get(SHOWN)!.data, (v, i) => v - before[i]) }
  scope.postMessage({ type: "done", judged: judge(task, model), shown })
}
