/*
 * retrieval/agentic-search: nine questions, a fixed pipeline (one search, one model call) against an agent with a
 * search tool and an open tool. At most 9 × (1 + 5) = 54 model calls.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/retrieval/agentic-search-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { grade, itemOf } from "../../../src/widgets/retrieval/rag-handbook.ts"
import { ANSWER_SYSTEM, answerPrompt } from "../../../src/widgets/retrieval/rag-pipeline.ts"
import { AGENT_SYSTEM, CASE_IDS, MAX_CALLS, TOOL_DEFS, pipelinePassages, runTool } from "../../../src/widgets/retrieval/agentic-search-tools.ts"

export const suite: Suite = {
  id: "agentic-search",
  chapter: "retrieval",
  variants: [
    { id: "fixed", label: "固定流水线", description: "用问题原话搜一次，把搜到的几段交给模型答" },
    { id: "agent", label: "Agent", description: "模型自己决定搜什么、打开哪段" },
  ],
  cases: CASE_IDS.map((id) => ({ id, task: itemOf(id).text })),
  async flow(ctx, v, c) {
    if (v.id === "fixed") return ctx.ask("生成", ANSWER_SYSTEM, answerPrompt(c.task, pipelinePassages(c.task)))
    return ctx.agent("循环", { system: AGENT_SYSTEM, task: c.task, tools: TOOL_DEFS, run: runTool, maxCalls: MAX_CALLS })
  },
  judge: ({ answer }, _v, c) => grade(c.id, answer),
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
