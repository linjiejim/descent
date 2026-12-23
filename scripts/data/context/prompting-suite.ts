/* context/prompting: 8 combinations of role, format rule and examples × 7 messages, once each. */
import { record } from "./suite.ts"
import { CASES, COMBOS, onOf, systemOf } from "../../../src/widgets/context/prompting-shop.ts"

await record(
  "prompting",
  COMBOS.flatMap((combo) => CASES.map((c) => ({ id: `${combo}-${c.id}`, system: systemOf(onOf(combo)), messages: c.message, maxTokens: 400 }))),
)
