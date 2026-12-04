/**
 * Entry point of the training worker. Create it with
 *   new Worker(new URL("./trainer.worker.ts", import.meta.url), { type: "module" })
 * (useTrainer does this for you). All the logic is in host.ts.
 */
import { createTrainerHost } from "./host.ts"
import type { TrainerEvent, TrainerRequest } from "./protocol.ts"

// typed by hand: the project compiles against the DOM lib, and adding the webworker lib beside it conflicts
const scope = self as unknown as {
  postMessage(message: TrainerEvent, transfer: Transferable[]): void
  onmessage: ((e: MessageEvent<TrainerRequest>) => void) | null
}
const host = createTrainerHost((event: TrainerEvent, transfer?: Transferable[]) => scope.postMessage(event, transfer ?? []))
scope.onmessage = (e: MessageEvent<TrainerRequest>) => host.handle(e.data)
