/** The timing experiment's worker: time the engine's attention at each length and post the results one by one. */
import { BENCH, timeAttention, type Timing } from "./attention-cost-bench"

const scope = self as unknown as { postMessage(m: Timing | { done: true }): void; onmessage: (() => void) | null }

scope.onmessage = () => {
  for (const T of BENCH.sizes) scope.postMessage({ T, ms: timeAttention(T) })
  scope.postMessage({ done: true })
}
