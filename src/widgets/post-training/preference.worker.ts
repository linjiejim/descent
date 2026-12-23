/* One DPO run of post-training/preference off the main thread, on the pairs the reader judged. */
import { unpackModel, type PackedGPT } from "../pretraining/train-gpt-pack.ts"
import { runDpo, type Choice, type DpoResult } from "./preference-core.ts"
import { makeTask } from "./sft-core.ts"

export interface DpoStart {
  model: PackedGPT
  corpus: string
  choices: Choice[]
}

const scope = self as unknown as {
  postMessage(message: DpoResult): void
  onmessage: ((e: MessageEvent<DpoStart>) => void) | null
}

scope.onmessage = (e) => {
  const { model, corpus, choices } = e.data
  scope.postMessage(runDpo(makeTask(model.chars, corpus), unpackModel(model), choices))
}
