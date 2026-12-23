/*
 * agent-systems/long-running: ten price changes, one tool call at a time, three ways of carrying the context.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent-systems/long-running-record.ts
 *
 * Every request and response body is kept (headers are not). 4096 output tokens, temperature 0, thinking off,
 * at most 60 calls, run once.
 */
import fs from "node:fs"
import path from "node:path"
import { assertNoSecret } from "../agent/record.ts"
import { ITEMS, KEEP_TURNS, NOTICE, NOTICE_AFTER, TASK, VARIANTS } from "../../../src/widgets/agent-systems/long-running-shop.ts"

const env = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`缺少环境变量 ${k}`)
  return v
}
const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
const key = env("DESCENT_LLM_API_KEY")
const model = env("DESCENT_LLM_MODEL")

const fn = (name: string, description: string, properties: Record<string, unknown>) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required: Object.keys(properties) } } })
const SET = fn("set_price", "把一个商品改成新价格（整元）。", { id: { type: "string" }, price: { type: "number" } })
const NOTE = fn("save_note", "覆盖写进度文件。写在里面的内容每次都会发给你。", { text: { type: "string" } })
const SYSTEM = "你是店里的运营助手，用工具干活。每次只调用一个工具，拿到结果再做下一步。"
const SYSTEM_NOTE = `${SYSTEM}你看到的对话只保留最近几轮，更早的会被去掉。凡是后面还要用到的要求和进度，立刻用 save_note 记进进度文件。`
const MAX_STEPS = 18
const ROOT = path.resolve(import.meta.dirname, "../../..")

let used = 0
let recorded = model
const raw: unknown[] = []
const trials: unknown[] = []

function save() {
  const recordedAt = new Date().toLocaleDateString("en-CA")
  for (const [file, value] of [
    [path.join(ROOT, "public/data/agent-systems/long-running.raw.json"), { about: "每个请求体和响应体原样保存（请求头不保存）。", recordedAt, runs: raw }],
    [path.join(ROOT, "src/widgets/agent-systems/long-running-runs.json"), { about: "每一步：改了哪个价、这次请求里有没有那条通知、进度文件内容。原文在 public/data/agent-systems/long-running.raw.json。", model: recorded, recordedAt, totalCalls: used, trials }],
  ] as const) {
    const out = `${JSON.stringify(value, null, 1)}\n`
    assertNoSecret(out, key)
    fs.writeFileSync(file, out)
  }
}

for (const v of VARIANTS) {
  const turns: any[][] = []
  let note = ""
  const calls: unknown[] = []
  const steps: unknown[] = []
  const done = new Set<string>()
  for (let n = 1; n <= MAX_STEPS; n++) {
    if (++used > 60) throw new Error("超过 60 次调用")
    const system = v.id === "note" ? `${SYSTEM_NOTE}\n\n进度文件：\n${note || "（空）"}` : SYSTEM
    const kept = v.id === "full" ? turns : turns.slice(-KEEP_TURNS)
    const messages = [{ role: "system", content: system }, { role: "user", content: TASK }, ...kept.flat()]
    const request = structuredClone({ model, max_tokens: 4096, temperature: 0, thinking: { type: "disabled" }, messages, tools: v.id === "note" ? [SET, NOTE] : [SET] })
    const res = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(request) })
    const text = await res.text()
    if (!res.ok) throw new Error(`${res.status}: ${text.split(key).join("<key>").slice(0, 300)}`)
    const response = JSON.parse(text)
    recorded = response.model
    calls.push({ request, response })
    const choice = response.choices[0]
    const asked = (choice.message.tool_calls ?? []) as any[]
    const sawNotice = JSON.stringify(messages.slice(2)).includes("店长刚发来") || (v.id === "note" && note.includes("联名"))
    const step: Record<string, unknown> = { say: choice.message.content ?? "", input: response.usage.prompt_tokens, sawNotice, noticeSent: JSON.stringify(messages).includes("店长刚发来"), note, ...(choice.finish_reason === "length" && { cut: true }) }
    steps.push(step)
    if (!asked.length) break
    const turn: any[] = [choice.message]
    asked.forEach((t, i) => {
      let out = "本系统一次只处理一个工具调用，这个没有执行。"
      if (i === 0) {
        const a = JSON.parse(t.function.arguments || "{}")
        if (t.function.name === "save_note") {
          note = String(a.text ?? "")
          step.saved = note
          out = "已写入进度文件"
        } else if (ITEMS.some((x) => x.id === a.id)) {
          step.set = { id: a.id, price: Number(a.price) }
          out = `${a.id} 已改为 ${a.price} 元。`
          if (a.id === NOTICE_AFTER && !done.has(a.id)) out += `\n${NOTICE}`
          done.add(a.id)
        } else out = "没有这个编号"
      }
      turn.push({ role: "tool", tool_call_id: t.id, content: out })
    })
    turns.push(turn)
    save()
  }
  raw.push({ variant: v.id, calls })
  trials.push({ variant: v.id, steps })
  save()
  console.log(v.id, "累计", used, JSON.stringify(steps.map((s: any) => (s.set ? `${s.set.id}=${s.set.price}${s.sawNotice ? "" : "*"}` : s.saved ? "note" : "end"))))
}
