/*
 * A second look at one failure of multi-agent-suite.ts: in the parcel task the subagent was stopped by the program
 * at its 4-call cap before it could report. Same task, same prompts, the subagent cap raised to the single
 * agent's 12. Added after seeing the first recording; the first one is kept and shown.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent-systems/multi-agent-cap-suite.ts
 */
import { recordSuite } from "../agent/suite.ts"
import { suite } from "./multi-agent-suite.ts"

await recordSuite({
  ...suite,
  id: "multi-agent-cap",
  variants: [{ id: "team", label: "子代理上限放到 12 次", description: "同样的编排，只把每个子代理的调用上限从 4 次放到 12 次。" }],
  cases: suite.cases.filter((c) => c.id === "parcel"),
  flow: (ctx, v, c) => suite.flow({ ask: ctx.ask, agent: (n, o) => ctx.agent(n, { ...o, maxCalls: 12 }) }, v, c),
})
