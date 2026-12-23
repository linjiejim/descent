/*
 * agent-systems/multi-agent: two look-it-up tasks, each done by one agent and by an orchestrator with subagents.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent-systems/multi-agent-suite.ts
 */
import { recordSuite, type Ctx, type Suite } from "../agent/suite.ts"
import type { ToolDef, ToolOutput } from "../agent/toy-tools.ts"
import { CASES, FACTS, PAGES, VARIANTS, found } from "../../../src/widgets/agent-systems/multi-agent-shop.ts"
import { DIRS } from "./dirs.ts"

export const AGENT_TOOLS: ToolDef[] = [
  { name: "list_pages", description: "列出资料库里所有页面的编号和标题。", inputSchema: { type: "object", properties: {} } },
  { name: "read_page", description: "按页面编号读一页的全文。", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
]

function run(name: string, input: unknown): ToolOutput {
  if (name === "list_pages") return { output: Object.entries(PAGES).map(([id, p]) => `${id} ${p.title}`).join("\n") }
  const page = PAGES[String((input as { id?: unknown }).id ?? "")]
  return page ? { output: `${page.title}\n${page.text}` } : { output: "没有这一页", isError: true }
}

const WORKER = "你负责查资料。只用工具返回的内容回答，不猜。"

async function flow(ctx: Ctx, variant: string, task: string): Promise<string> {
  if (variant === "single") return ctx.agent("单个 Agent", { system: WORKER, task, tools: AGENT_TOOLS, run, maxCalls: 12 })
  const plan = await ctx.ask(
    "编排者分工",
    "你是编排者，手下的子代理能读资料库。子代理看不到用户的原话，也看不到彼此，各自同时开工。把任务拆给 1 到 4 个子代理，只输出一个 JSON 字符串数组，每个元素是给一个子代理的完整任务说明。",
    task,
  )
  const briefs = (JSON.parse(/\[[\s\S]*\]/.exec(plan)![0]) as string[]).slice(0, 4)
  const reports = await Promise.all(
    briefs.map((b, i) => ctx.agent(`子代理 ${i + 1}`, { system: `${WORKER}最后只交结论。`, task: b, tools: AGENT_TOOLS, run, maxCalls: 4 })),
  )
  return ctx.ask("编排者汇总", "你是编排者。根据子代理交回的结论回答用户，没查到的直说。", `用户的任务：${task}\n\n${reports.map((r, i) => `子代理 ${i + 1} 的任务：${briefs[i]}\n交回：${r}`).join("\n\n")}`)
}

export const suite: Suite = {
  id: "multi-agent",
  variants: VARIANTS.map((v) => ({ ...v })),
  cases: CASES.map(({ id, task }) => ({ id, task })),
  maxTokens: 4096,
  ...DIRS,
  flow: (ctx, v, c) => flow(ctx, v.id, c.task),
  judge({ answer }, _v, c) {
    const n = found(c.id, answer).filter(Boolean).length
    return { ok: n === FACTS[c.id].length, note: `${FACTS[c.id].length} 项里答出 ${n} 项` }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
