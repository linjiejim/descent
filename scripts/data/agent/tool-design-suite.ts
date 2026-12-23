/*
 * agent/tool-design: the same five-function shop, described two ways (vague names and one-word descriptions, or
 * clear ones) and returning two ways (the whole internal record, or only what a person would read). Same five
 * questions for each of the four combinations, once each, at most 3 calls per question. All data is made up.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/tool-design-suite.ts
 */
import { recordSuite, type Suite } from "./suite.ts"
import { CASES, DATA, SYSTEM, VARIANTS, kindOf, toolsOf } from "../../../src/widgets/agent/tool-design-shop.ts"

export const suite: Suite = {
  id: "tool-design",
  variants: VARIANTS,
  cases: CASES.map(({ id, task }) => ({ id, task })),
  flow(ctx, v, c) {
    const [style, size] = v.id.split("-") as ["vague" | "clear", "long" | "short"]
    return ctx.agent("查询", {
      system: SYSTEM,
      task: c.task,
      tools: toolsOf(style),
      maxCalls: 3,
      run: (name) => {
        const kind = kindOf(name)
        return kind ? { output: JSON.stringify(DATA[kind][size]) } : { output: `没有叫 ${name} 的工具`, isError: true }
      },
    })
  },
  judge({ answer, stages }, _v, c) {
    const first = stages[0]?.run.toolRuns[0]
    const picked = first ? kindOf(first.name) : undefined
    const right = CASES.find((x) => x.id === c.id)!.answer.test(answer)
    return { ok: right, note: `第一次选的工具${picked === c.id ? "对" : picked ? "错" : "没有"}，回答${right ? "对" : "不对"}` }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
