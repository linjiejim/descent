/*
 * agent/agent-context: four questions, asked over each way of keeping three of five pieces of history, over the whole
 * history, and over one summary the model writes itself (once, without seeing the questions).
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/agent-context-suite.ts
 */
import { recordSuite, type Suite } from "./suite.ts"
import { ITEMS, PICKS, QUESTIONS, SUMMARIZE, SYSTEM, recordOf } from "../../../src/widgets/agent/agent-context-shop.ts"

const ALL = ITEMS.map((i) => i.id).join("")
let summary: string | undefined

export const suite: Suite = {
  id: "agent-context",
  variants: [
    ...PICKS.map((id) => ({ id, label: id, description: `只留 ${id}` })),
    { id: "full", label: "全留", description: "五条都在。" },
    { id: "model", label: "模型压缩", description: "模型先把五条压成一份备忘。" },
  ],
  cases: QUESTIONS.map((q) => ({ id: q.id, task: q.q })),
  async flow(ctx, v, c) {
    if (v.id === "model") summary ??= await ctx.ask("写备忘", SUMMARIZE, recordOf(ALL))
    const record = v.id === "model" ? summary! : recordOf(v.id === "full" ? ALL : v.id)
    return ctx.ask("回答", SYSTEM, `记录：\n${record}\n\n问题：${c.task}`)
  },
  judge({ answer }, _v, c) {
    const q = QUESTIONS.find((x) => x.id === c.id)!
    const ok = q.pass.test(answer) && !("fail" in q && q.fail.test(answer))
    return { ok, note: ok ? "答上了" : `应当是：${q.expect}` }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
