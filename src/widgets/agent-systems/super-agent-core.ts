/*
 * agent-systems/super-agent: four engineering features as switches, four things that happen, and what each set-up
 * does with them. Hand-written rules (示意): no model is called. The same rules feed the lab, the film and the tests.
 */
export type Feature = "events" | "workers" | "durable" | "channels"

export const FEATURES: { id: Feature; label: string; adds: string; cost: string }[] = [
  { id: "events", label: "常驻，订阅事件", adds: "事件入口", cost: "无关的事件也可能叫醒它，交给模型判断才会花模型调用" },
  { id: "workers", label: "编排者加多个会话", adds: "编排者 + 工作会话", cost: "派活和交接多花调用，会话之间要对得上" },
  { id: "durable", label: "记录放在运行环境之外", adds: "会话记录", cost: "要存、要能按记录重建环境" },
  { id: "channels", label: "接进聊天等渠道", adds: "聊天渠道", cost: "进来的入口变多，夹带假指令的机会也变多" },
]

export const EVENTS: { id: string; what: string; needs: Feature; without: string; with: string }[] = [
  { id: "ci", what: "半夜，代码库的自动测试挂了。没有人开口。", needs: "events", without: "没有人发消息，它根本不会启动。早上才有人发现。", with: "测试失败作为事件送进来，它接了这件事。" },
  { id: "second", what: "它正在修这个问题，又来了第二个请求：改一处文档。", needs: "workers", without: "只有一段对话：第二件事要么排队，要么和第一件搅在一起。", with: "编排者另开一个会话做第二件，两边各用各的上下文。" },
  { id: "crash", what: "跑代码的那台环境突然没了。", needs: "durable", without: "经过只在那台环境的内存里，只能从头再来。", with: "会话记录在外面，换一台环境，按记录接着做。" },
  { id: "ask", what: "同事在群聊里问：那个测试修好了吗？", needs: "channels", without: "它只在自己的窗口里说话，同事看不到。", with: "它在群里回一段短进度。" },
]

export type On = Record<Feature, boolean>
export const NONE: On = { events: false, workers: false, durable: false, channels: false }

/** Without events nothing wakes it, so the events that follow the first find nothing running. */
export function outcome(on: On, k: number): { ok: boolean; text: string } {
  const e = EVENTS[k]
  if (!on.events && k > 0) return { ok: false, text: "前面那件事它没接到，这一件无从谈起。" }
  return on[e.needs] ? { ok: true, text: e.with } : { ok: false, text: e.without }
}

export const handled = (on: On) => EVENTS.filter((_, k) => outcome(on, k).ok).length
export const costs = (on: On) => FEATURES.filter((f) => on[f.id]).map((f) => f.cost)

/** The four uses of the word, each as its source puts it. */
export const MEANINGS = [
  { use: "一个 Agent 配很多工具和多个模型的产品", who: "Genspark 的 Super Agent（VentureBeat，2025 年 6 月）", what: "9 个大语言模型、80 多个工具、10 个以上数据集" },
  { use: "多个 Agent 分头做研究的产品", who: "Airtable 的 Superagent（VentureBeat，2026 年 1 月）", what: "一个编排者做计划和派活，专门的 Agent 并行研究" },
  { use: "行业趋势里的一个词", who: "IBM 的 Chris Hay（IBM Think，2026 年 1 月）", what: "一个入口发起任务，在浏览器、编辑器、收件箱之间干活" },
  { use: "一种系统架构的名字", who: "DeepSeek 的 Super-agent 设计和开源原型（2026 年）", what: "原型里：主会话分派、每个工单一个会话、外部事件触发" },
] as const
