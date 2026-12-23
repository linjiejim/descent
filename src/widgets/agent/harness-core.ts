/*
 * agent/harness: the loop, one small step at a time, with a fake model that replays the replies of one recorded run.
 * `mem` is what the running program holds; `disk` is the log that survives a power cut. Pure functions, so the lab,
 * the film and the tests run the very same loop.
 */
import { SYSTEM, TASK, checkInput, runHarnessTool } from "./harness-shop.ts"
import replies from "./harness-replies.json"
import runs from "./harness-runs.json"

export const RUNS = runs

export interface Reply {
  role: string
  content: string
  tool_calls?: { id: string; type: string; function: { name: string; arguments: string } }[]
}
export const REPLIES = replies as unknown as Reply[]

export type Entry = { kind: "model"; reply: Reply } | { kind: "tool"; id: string; name: string; output: string }

export type Policy = "none" | "log" | "key"
export const POLICIES: { id: Policy; label: string; description: string }[] = [
  { id: "none", label: "不记日志", description: "对话只放在内存里。" },
  { id: "log", label: "每步记日志", description: "模型的回复和工具结果，拿到就写进磁盘上的日志。" },
  { id: "key", label: "记日志，加幂等键", description: "另外给退款带上这次工具调用的编号，这次模拟中退款系统一直保留编号，重复请求只办一次。" },
]

export const PHASES = {
  build: "拼上下文",
  call: "调模型",
  logReply: "记下回复",
  check: "校验参数",
  run: "执行工具",
  logResult: "记下结果",
  done: "完成",
  off: "断电了",
} as const
export type Phase = keyof typeof PHASES

export interface State {
  policy: Policy
  phase: Phase
  mem: Entry[]
  disk: Entry[]
  modelCalls: number
  /** Refunds the shop has booked: it sits outside the program and survives a power cut. */
  refunds: { key: string; amount: number }[]
  /** What the last step did, in one line. */
  note: string
}

export const start = (policy: Policy): State => ({ policy, phase: "build", mem: [], disk: [], modelCalls: 0, refunds: [], note: "还没开始。" })

/** The messages sent with the next model call, rebuilt from what is in memory. */
export function messagesOf(mem: Entry[]) {
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: TASK },
    ...mem.map((e) => (e.kind === "model" ? e.reply : { role: "tool", tool_call_id: e.id, content: e.output })),
  ]
}

const repliesIn = (mem: Entry[]) => mem.filter((e) => e.kind === "model").length
const lastReply = (mem: Entry[]) => mem.flatMap((e) => (e.kind === "model" ? [e.reply] : [])).at(-1)
/** The tool call of the last reply that has no result yet. */
export function pending(mem: Entry[]) {
  const call = lastReply(mem)?.tool_calls?.[0]
  return call && !mem.some((e) => e.kind === "tool" && e.id === call.id) ? call : null
}

export function step(s: State): State {
  const save = (e: Entry): Entry[] => (s.policy === "none" ? s.disk : [...s.disk, e])
  switch (s.phase) {
    case "build":
      return { ...s, phase: "call", note: `拼好 ${messagesOf(s.mem).length} 条消息。` }
    case "call": {
      const reply = REPLIES[repliesIn(s.mem)]
      return { ...s, phase: "logReply", mem: [...s.mem, { kind: "model", reply }], modelCalls: s.modelCalls + 1, note: reply.tool_calls ? `模型要调用 ${reply.tool_calls[0].function.name}。` : "模型给出了回答。" }
    }
    case "logReply": {
      const e = s.mem.at(-1) as Extract<Entry, { kind: "model" }>
      const done = !e.reply.tool_calls
      return { ...s, phase: done ? "done" : "check", disk: save(e), note: s.policy === "none" ? "这种设置不写日志。" : "回复写进日志。" }
    }
    case "check": {
      const call = pending(s.mem)!
      const { name, arguments: args } = call.function
      let input: unknown
      try {
        input = JSON.parse(args)
      } catch {
        input = null
      }
      const bad = checkInput(name, input)
      if (bad) {
        const error: Entry = { kind: "tool", id: call.id, name, output: bad }
        return { ...s, phase: "logResult", mem: [...s.mem, error], note: bad }
      }
      return { ...s, phase: "run", note: "参数齐全，类型对。" }
    }
    case "run": {
      const call = pending(s.mem)!
      const name = call.function.name
      const input = JSON.parse(call.function.arguments)
      const { output } = runHarnessTool(name, input)
      let refunds = s.refunds
      let note = `执行了 ${name}。`
      if (name === "create_refund") {
        if (s.policy === "key" && refunds.some((r) => r.key === call.id)) note = "退款系统见过这个编号，没有再退。"
        else {
          refunds = [...refunds, { key: call.id, amount: (input as { amount: number }).amount }]
          note = `退款系统办了一笔 ${(input as { amount: number }).amount} 元。`
        }
      }
      return { ...s, phase: "logResult", mem: [...s.mem, { kind: "tool", id: call.id, name, output }], refunds, note }
    }
    case "logResult":
      return { ...s, phase: "build", disk: save(s.mem.at(-1)!), note: s.policy === "none" ? "这种设置不写日志。" : "结果写进日志。" }
    default:
      return s
  }
}

/** Power cut: whatever was only in memory is gone. The log and the shop's refunds are not. */
export const cut = (s: State): State => (s.phase === "off" || s.phase === "done" ? s : { ...s, phase: "off", mem: [], note: "内存里的东西没了。日志和已经办的退款还在。" })

/** Start again from the log alone, and work out from it what comes next. */
export function restart(s: State): State {
  if (s.phase !== "off") return s
  const mem = [...s.disk]
  const phase: Phase = pending(mem) ? "check" : lastReply(mem) && !lastReply(mem)!.tool_calls ? "done" : "build"
  return { ...s, mem, phase, note: mem.length ? `从日志读回 ${mem.length} 条，接着做「${PHASES[phase]}」。` : "日志是空的，从头开始。" }
}

export function runToEnd(s: State): State {
  let x = s
  for (let i = 0; i < 200 && x.phase !== "done" && x.phase !== "off"; i++) x = step(x)
  return x
}

/** Steps until the refund has just been booked and its result is not logged yet. */
export function runToRefund(s: State): State {
  let x = s
  for (let i = 0; i < 200 && x.phase !== "done" && x.phase !== "off" && !(x.phase === "logResult" && (x.mem.at(-1) as { name?: string }).name === "create_refund"); i++) x = step(x)
  return x
}
