/*
 * retrieval/rag-failures: twelve harder questions answered with the whole handbook as material, and two fee
 * questions answered from a stale index (old rule only) and from one holding both versions. 16 model calls.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/retrieval/rag-failures-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { HANDBOOK, OLD_LATE_FEE, grade, itemOf } from "../../../src/widgets/retrieval/rag-handbook.ts"
import { ANSWER_SYSTEM, answerPrompt } from "../../../src/widgets/retrieval/rag-pipeline.ts"
import { HARD, STALE_IDS, gradeHard, passages } from "../../../src/widgets/retrieval/rag-failures-cases.ts"

export const suite: Suite = {
  id: "rag-failures",
  chapter: "retrieval",
  variants: [
    { id: "full", label: "整本手册", description: "资料是整本手册" },
    { id: "stale", label: "旧版资料", description: "索引里只有旧的逾期费" },
    { id: "both", label: "新旧都在", description: "索引里新旧两版逾期费都在" },
  ],
  cases: [...HARD.map((c) => ({ id: c.id, task: c.text })), ...STALE_IDS.map((id) => ({ id, task: itemOf(id).text }))],
  async flow(ctx, v, c) {
    const stale = STALE_IDS.includes(c.id)
    if (stale !== (v.id !== "full")) return ""
    return ctx.ask("生成", ANSWER_SYSTEM, answerPrompt(c.task, passages(v.id as "full", c.task)))
  },
  judge: ({ answer }, _v, c) => (STALE_IDS.includes(c.id) ? grade(c.id, answer) : gradeHard(c.id, answer)),
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
