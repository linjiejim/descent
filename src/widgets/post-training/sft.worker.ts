/*
 * The fine-tuning of post-training/sft, off the main thread: take the pretrained small GPT, add the three template
 * tokens, train on question–answer couplets, and every EVAL_EVERY steps ask it for each topic and judge the answers.
 */
import { packModel, type PackedGPT } from "../pretraining/train-gpt-pack.ts"
import { EVAL_EVERY, STEPS, SftTrainer, judge, makeTask, startModel, unseenTopics, type Judged } from "./sft-core.ts"

export interface SftStart {
  base: PackedGPT
  corpus: string
  nData: number
}

export type SftEvent =
  | { type: "look"; step: number; judged: Judged }
  | { type: "loss"; step: number; loss: number }
  | { type: "done"; step: number; model: PackedGPT; unseen: Judged }

const scope = self as unknown as {
  postMessage(message: SftEvent): void
  onmessage: ((e: MessageEvent<SftStart>) => void) | null
}

scope.onmessage = (e) => {
  const { base, corpus, nData } = e.data
  const task = makeTask(base.chars, corpus)
  const trainer = new SftTrainer(task, startModel(base, task), nData)
  const look = () => scope.postMessage({ type: "look", step: trainer.step, judged: judge(task, trainer.model) })
  look()
  // the page stops a run by ending the worker, so the loop needs no messages in between
  while (trainer.step < STEPS) {
    const loss = trainer.trainStep()
    scope.postMessage({ type: "loss", step: trainer.step, loss })
    if (trainer.step % EVAL_EVERY === 0) look()
  }
  scope.postMessage({ type: "done", step: trainer.step, model: packModel(trainer.model, task.chars), unseen: judge(task, trainer.model, unseenTopics(task)) })
}
