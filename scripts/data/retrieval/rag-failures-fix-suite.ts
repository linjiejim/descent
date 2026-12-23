/*
 * retrieval/rag-failures: after the first recording, one changed step for three of the failures, run once each.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/retrieval/rag-failures-fix-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { grade, itemOf } from "../../../src/widgets/retrieval/rag-handbook.ts"
import { ANSWER_SYSTEM, answerPrompt } from "../../../src/widgets/retrieval/rag-pipeline.ts"
import { FIX_LINES, gradeHard, hardOf, passages } from "../../../src/widgets/retrieval/rag-failures-cases.ts"

export const suite: Suite = {
  id: "rag-failures-fix",
  chapter: "retrieval",
  variants: [{ id: "fix", label: "改掉一步", description: "指令加一句，或换成现行索引" }],
  cases: [...Object.keys(FIX_LINES).map((id) => ({ id, task: hardOf(id).text })), { id: "saw", task: itemOf("saw").text }],
  flow: (ctx, _v, c) =>
    c.id === "saw"
      ? ctx.ask("生成", ANSWER_SYSTEM, answerPrompt(c.task, passages("current", c.task)))
      : ctx.ask("生成", `${ANSWER_SYSTEM}${FIX_LINES[c.id]}`, answerPrompt(c.task, passages("full", c.task))),
  judge: ({ answer }, _v, c) => (c.id === "saw" ? grade(c.id, answer) : gradeHard(c.id, answer)),
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
