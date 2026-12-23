/*
 * agent/harness: one agent run, recorded once. The page replays the model's replies from it through its own loop.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/harness-suite.ts
 */
import { writeFileSync } from "node:fs"
import path from "node:path"
import { recordSuite, type Suite } from "./suite.ts"
import { HARNESS_TOOLS, SYSTEM, TASK, runHarnessTool } from "../../../src/widgets/agent/harness-shop.ts"

/** The assistant messages exactly as they came back, for the fake model of the page. */
const replies: unknown[] = []

export const suite: Suite = {
  id: "harness",
  variants: [{ id: "run", label: "一次运行", description: "查订单、查规则、计算、登记退款。" }],
  cases: [{ id: "refund", task: TASK }],
  flow: (ctx) => ctx.agent("循环", { system: SYSTEM, task: TASK, tools: HARNESS_TOOLS, run: runHarnessTool, maxCalls: 8 }),
  judge({ stages }) {
    replies.push(...stages[0].run.calls.map((c) => (c.response as any).choices[0].message))
    return { ok: stages[0].run.toolRuns.some((t) => t.name === "create_refund"), note: "是否登记了退款" }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await recordSuite(suite)
  writeFileSync(path.resolve(import.meta.dirname, "../../../src/widgets/agent/harness-replies.json"), `${JSON.stringify(replies, null, 1)}\n`)
}
