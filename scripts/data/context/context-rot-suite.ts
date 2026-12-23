/* context/context-rot: 2 questions × 3 lengths × 5 randomly generated logs, once each. */
import { record } from "./suite.ts"
import { SEEDS, SIZES, SYSTEM, TASKS, idOf, messageOf } from "../../../src/widgets/context/context-rot-shop.ts"

await record(
  "context-rot",
  TASKS.flatMap((t) => SIZES.flatMap((s) => SEEDS.map((seed) => ({ id: idOf(t.id, s.id, seed), system: SYSTEM, messages: messageOf(s.id, seed, t.id), maxTokens: 400 })))),
)
