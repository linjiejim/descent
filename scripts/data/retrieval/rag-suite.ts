/*
 * retrieval/rag: eight questions about the made-up handbook, three chunk sizes through recall → rerank → answer,
 * and the same questions with no material at all. 3 × 8 × 2 + 8 = 56 model calls.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/retrieval/rag-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { ITEMS, grade } from "../../../src/widgets/retrieval/rag-handbook.ts"
import { ANSWER_SYSTEM, BARE_SYSTEM, CHUNKS, RERANK_SYSTEM, SIZES, answerPrompt, parsePicks, recall, rerankPrompt, type Size } from "../../../src/widgets/retrieval/rag-pipeline.ts"

const IDS = ["drill", "generator", "late", "monday", "course", "senior", "count", "bit"]

export const suite: Suite = {
  id: "rag",
  chapter: "retrieval",
  variants: [
    ...(Object.keys(SIZES) as Size[]).map((s) => ({ id: s, label: SIZES[s].label, description: `每块最多 ${SIZES[s].chars} 字：召回、重排、生成` })),
    { id: "none", label: "不给资料", description: "直接问模型" },
  ],
  cases: ITEMS.filter((q) => IDS.includes(q.id)).map((q) => ({ id: q.id, task: q.text })),
  async flow(ctx, v, c) {
    if (v.id === "none") return ctx.ask("生成", BARE_SYSTEM, c.task)
    const chunks = CHUNKS[v.id as Size]
    const texts = recall(chunks, c.task).map((x) => chunks[x.i].text)
    const reply = await ctx.ask("重排", RERANK_SYSTEM, rerankPrompt(c.task, texts))
    return ctx.ask("生成", ANSWER_SYSTEM, answerPrompt(c.task, parsePicks(reply, texts.length).map((k) => texts[k])))
  },
  judge: ({ answer }, _v, c) => grade(c.id, answer),
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
