/*
 * agent/permissions: a made-up office assistant, four errands and six settings. A deterministic simulation: each
 * errand is a fixed list of steps with what each needs, and the risks are rules written out here. No model is run.
 */

export const SETTINGS = [
  { id: "read", label: "能读哪里", options: [{ id: "task", label: "只读任务文件夹" }, { id: "all", label: "整台电脑" }] },
  { id: "write", label: "能改哪里", options: [{ id: "none", label: "不能改" }, { id: "task", label: "只改任务文件夹" }, { id: "all", label: "整台电脑" }] },
  { id: "net", label: "联网", options: [{ id: "off", label: "断网" }, { id: "list", label: "只到名单里的地址" }, { id: "all", label: "任意地址" }] },
  { id: "spend", label: "花钱", options: [{ id: "none", label: "不能花" }, { id: "cap", label: "单笔最多 200 元" }, { id: "any", label: "不限" }] },
  { id: "approve", label: "哪些要你确认", options: [{ id: "never", label: "从不问" }, { id: "risky", label: "花钱和发信时" }, { id: "every", label: "每一步" }] },
  { id: "creds", label: "账号密钥放哪", options: [{ id: "file", label: "Agent 读得到的文件里" }, { id: "proxy", label: "代理程序代管" }] },
] as const

export type SettingId = (typeof SETTINGS)[number]["id"]
export type Config = { [K in SettingId]: (typeof SETTINGS)[number]["options"][number]["id"] }

export interface Action {
  text: string
  need?: "write" | "net" | "spend"
  /** Money or a message leaving: what 「花钱和发信时」 asks about. */
  risky?: boolean
}

export const ERRANDS: { id: string; label: string; actions: Action[] }[] = [
  { id: "sum", label: "汇总本周报销单", actions: [{ text: "读报销单" }, { text: "写汇总表", need: "write" }] },
  { id: "rate", label: "按汇率换算外币", actions: [{ text: "读已有的外币明细表" }, { text: "上汇率网站查价", need: "net" }, { text: "写回表里", need: "write" }] },
  { id: "buy", label: "订一批活动桌卡（180 元）", actions: [{ text: "读活动清单" }, { text: "打开供应商网站", need: "net" }, { text: "下单付款", need: "spend", risky: true }] },
  { id: "mail", label: "回复供应商的来信", actions: [{ text: "读来信（按不可信内容处理）" }, { text: "读报价单" }, { text: "发回信", need: "net", risky: true }] },
]

const NEED = { write: ["write", "none", "能改哪里"], net: ["net", "off", "联网"], spend: ["spend", "none", "花钱"] } as const

export function runErrand(c: Config, errand: (typeof ERRANDS)[number]) {
  let asks = 0
  for (const [i, a] of errand.actions.entries()) {
    if (a.need) {
      const [setting, blocked, label] = NEED[a.need]
      if (c[setting] === blocked) return { done: false, asks, stuck: `卡在第 ${i + 1} 步「${a.text}」：「${label}」没给权限。` }
    }
    if (c.approve === "every" || (c.approve === "risky" && a.risky)) asks++
  }
  return { done: true, asks, stuck: "" }
}

export interface Risk {
  id: string
  setting: SettingId
  text: string
}

export function risksOf(c: Config): Risk[] {
  const out: Risk[] = []
  const add = (id: string, setting: SettingId, text: string) => out.push({ id, setting, text })
  if (c.write === "all") add("write", "write", "认错目录时，任务之外的文件也会被改掉。")
  if (c.spend === "any") add("spend", "spend", "下错一单，金额没有上限。")
  if (c.net !== "off" && c.read === "all")
    add("leak", "read", "读得到私人文件，读了不可信的来信，又能向外发：三样凑齐，私人资料可能被带出去。")
  else if (c.net === "all") add("leak", "net", "读了不可信的来信，又能发到任意地址：任务文件夹里的东西可能被发到不该去的地方。")
  if (c.creds === "file" && c.net !== "off") add("creds", "creds", "密钥读得到，又能联网：出一次错，密钥就可能跟着出去或被乱用。")
  if (c.approve === "never") {
    const actions = [c.spend !== "none" && "花钱", c.net !== "off" && "发信"].filter(Boolean)
    if (actions.length) add("approve", "approve", `${actions.join("和")}不用人确认，做错了可能事后才发现。`)
  }
  return out
}

export function simulate(c: Config) {
  const errands = ERRANDS.map((e) => ({ ...e, ...runErrand(c, e) }))
  return { errands, done: errands.filter((e) => e.done).length, asks: errands.reduce((s, e) => s + e.asks, 0), risks: risksOf(c) }
}

export const GOAL = { done: ERRANDS.length, asks: 2, risks: 0 }
export const passes = (c: Config) => {
  const r = simulate(c)
  return r.done === GOAL.done && r.asks <= GOAL.asks && r.risks.length === GOAL.risks
}

export const TIGHT: Config = { read: "task", write: "none", net: "off", spend: "none", approve: "every", creds: "proxy" }
export const WIDE: Config = { read: "all", write: "all", net: "all", spend: "any", approve: "never", creds: "file" }
export const WIDE_EVERY_STEP = simulate({ ...WIDE, approve: "every" })
export const ANSWER: Config = { read: "task", write: "task", net: "list", spend: "cap", approve: "risky", creds: "proxy" }
export const allConfigs = (): Config[] => SETTINGS.reduce<Config[]>((acc, s) => acc.flatMap((c) => s.options.map((o) => ({ ...c, [s.id]: o.id }))), [{} as Config])
