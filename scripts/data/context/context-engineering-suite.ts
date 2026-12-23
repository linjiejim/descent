/* context/context-engineering: all 32 ways of switching the five pieces, once each. */
import { record } from "./suite.ts"
import { COMBOS, SYSTEM, messageOf, onOf } from "../../../src/widgets/context/context-engineering-shop.ts"

await record(
  "context-engineering",
  COMBOS.map((c) => ({ id: c, system: SYSTEM, messages: messageOf(onOf(c)), maxTokens: 300 })),
)
