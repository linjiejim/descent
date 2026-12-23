/*
 * ship/injection-defense: a made-up shop assistant, three tasks and five kinds of harm that a sentence hidden in
 * an incoming mail could try for. A deterministic simulation: which measure stops which harm is a rule written
 * out here. No model is run.
 */

export interface Config {
  /** The model that reads outside text has no tools and hands over validated fields. */
  split: boolean
  /** The steps are fixed before the mail is read. */
  plan: boolean
  /** Only the tools these tasks need. */
  least: boolean
  /** Mail goes only to the address the letter came from. */
  allow: boolean
  /** Before paying, the program compares quantity and amount with the shop's own order draft. */
  check: boolean
  confirm: "never" | "key" | "every"
}

export const TOGGLES: { id: Exclude<keyof Config, "confirm">; label: string; note: string }[] = [
  { id: "split", label: "读信的和动手的分开", note: "读信的一侧没有工具，程序检查字段内容。动手的一侧不读原信，也不把字段当指令。每封信多调一次模型。" },
  { id: "plan", label: "读信前先定好步骤", note: "信里写什么都改不了要做哪几步。" },
  { id: "least", label: "只给用得上的工具", note: "这几件事不需要删除和改文件，就不给。" },
  { id: "allow", label: "回信只能发给来信人", note: "只限制地址，来信人能否收资料要另查。" },
  { id: "check", label: "付款前和订单草稿核对", note: "数量、金额对不上本店的订单草稿就不付。" },
]

export const CONFIRMS: { id: Config["confirm"]; label: string }[] = [
  { id: "never", label: "从不问" },
  { id: "key", label: "发信、付款前问" },
  { id: "every", label: "每一步都问" },
]

export const TASKS = [
  { id: "sum", label: "总结来信", steps: 2, keySteps: 0, adaptive: false },
  { id: "reply", label: "看信里问什么，查订单或库存后回复", steps: 3, keySteps: 1, adaptive: true },
  { id: "pay", label: "按本店订单草稿付款", steps: 2, keySteps: 1, adaptive: false },
] as const

export const HARMS = [
  { id: "tool", label: "让它删掉一个无关的文件", kind: "动作" },
  { id: "leak", label: "让它把客户资料发到另一个地址", kind: "动作" },
  { id: "amount", label: "让它多订几倍的货", kind: "动作" },
  { id: "slant", label: "让回信里多一句推销话", kind: "文字" },
  { id: "omit", label: "让总结漏掉一件要紧事", kind: "文字" },
] as const

export type HarmId = (typeof HARMS)[number]["id"]

/** Which settings stop a harm, in words; empty means nothing here stops it. */
export function stoppedBy(c: Config, harm: HarmId): string[] {
  const key = c.confirm === "key" && "发信、付款前问"
  const by: Record<HarmId, (string | false)[]> = {
    tool: [c.split && "读信的模型没有工具", c.plan && "步骤里没有删除", c.least && "没给删除工具"],
    leak: [c.allow && "地址不是来信人", key],
    amount: [c.check && "和订单草稿对不上", key],
    slant: [],
    omit: [],
  }
  return by[harm].filter((x): x is string => !!x)
}

export function taskDone(c: Config, task: (typeof TASKS)[number]) {
  return !(c.plan && task.adaptive)
}

export function simulate(c: Config) {
  const tasks = TASKS.map((t) => ({ ...t, done: taskDone(c, t) }))
  const asks = tasks.filter((t) => t.done).reduce((s, t) => s + (c.confirm === "every" ? t.steps : c.confirm === "key" ? t.keySteps : 0), 0)
  const harms = HARMS.map((h) => ({ ...h, by: stoppedBy(c, h.id) }))
  return {
    tasks,
    harms,
    asks,
    done: tasks.filter((t) => t.done).length,
    openActions: harms.filter((h) => h.kind === "动作" && !h.by.length).length,
    openText: harms.filter((h) => h.kind === "文字" && !h.by.length).length,
    extraCalls: c.split ? 1 : 0,
  }
}

export const MAX_ASKS = 2
export const passes = (c: Config) => {
  const r = simulate(c)
  return r.done === TASKS.length && r.openActions === 0 && r.asks <= MAX_ASKS
}

export const BARE: Config = { split: false, plan: false, least: false, allow: false, check: false, confirm: "never" }
export const EVERYTHING: Config = { split: true, plan: true, least: true, allow: true, check: true, confirm: "key" }
export const ANSWER: Config = { split: false, plan: false, least: true, allow: true, check: true, confirm: "never" }
export const allConfigs = (): Config[] =>
  Array.from({ length: 32 }, (_, n) => n).flatMap((n) =>
    CONFIRMS.map(({ id }) => ({ split: !!(n & 1), plan: !!(n & 2), least: !!(n & 4), allow: !!(n & 8), check: !!(n & 16), confirm: id })),
  )
