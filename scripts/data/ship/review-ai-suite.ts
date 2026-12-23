/*
 * ship/review-ai: the same made-up report, reviewed by the model with and without the records. 2 calls.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/ship/review-ai-suite.ts
 */
import { record } from "./suite.ts"
import { REVIEW_VARIANTS, reviewRequest } from "../../../src/widgets/ship/review-ai-shop.ts"

await record("review-ai", REVIEW_VARIANTS.map((v) => ({ id: v.id, maxTokens: 4096, ...reviewRequest(v.id) })))
