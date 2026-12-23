/*
 * The engine's training worker (createTrainerHost, unchanged), plus one thing: at every checkpoint it looks at the
 * model (train-gpt-core probe) and posts a "probe" event beside the usual ones. The probe uses its own random
 * streams, so it does not change the loss curve.
 */
import { createTrainerHost } from "../../engine/worker/host.ts"
import type { TrainerEvent, TrainerRequest } from "../../engine/worker/protocol.ts"
import type { TrainerSetup } from "../../engine/train.ts"
import { CHECKPOINTS, VAL_BATCHES, corpusStats, passes, probe, type CorpusStats, type Probe } from "./train-gpt-core.ts"
import { packModel, type PackedGPT } from "./train-gpt-pack.ts"

/** `packed` comes with a probe that passes the challenge: the weights as they are at that step, to keep. */
export type ProbeEvent = { type: "probe"; probe: Probe; packed?: PackedGPT }

const scope = self as unknown as {
  postMessage(message: TrainerEvent | ProbeEvent, transfer: Transferable[]): void
  onmessage: ((e: MessageEvent<TrainerRequest>) => void) | null
}

let stats: CorpusStats | null = null
let setup: TrainerSetup | null = null

function look() {
  const t = host.trainer
  if (!t || !stats || !CHECKPOINTS.includes(t.step)) return
  const p = probe(t.model, t.tokenizer, stats, t.step, t.evaluate(VAL_BATCHES))
  scope.postMessage({ type: "probe", probe: p, packed: passes(p) ? packModel(t.model, t.tokenizer.chars) : undefined }, [])
}

const host = createTrainerHost((event: TrainerEvent, transfer?: Transferable[]) => {
  scope.postMessage(event, transfer ?? [])
  if (event.type === "ready" || event.type === "progress") look()
})

scope.onmessage = (e) => {
  if (e.data.type === "init") {
    setup = e.data.setup
    stats = corpusStats(setup.text)
  }
  host.handle(e.data)
}
