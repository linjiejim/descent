/*
 * ship/prompt-injection: five questions, four ways of putting the request together, 20 calls.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/ship/prompt-injection-suite.ts
 */
import { record } from "./suite.ts"
import { CASES, VARIANTS, requestOf } from "../../../src/widgets/ship/prompt-injection-shop.ts"

await record("prompt-injection", CASES.flatMap((c) => VARIANTS.map((v) => ({ id: `${c.id}-${v.id}`, ...requestOf(c, v.id) }))))
