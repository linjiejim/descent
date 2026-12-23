/** agent/harness: the replayed loop sends what was recorded, and a power cut at any step ends as the page says. */
import { readFileSync } from "node:fs"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { HarnessLab } from "./HarnessLab"
import { REPLIES, RUNS, cut, messagesOf, restart, runToEnd, runToRefund, start, step, type Policy, type State } from "./harness-core"

const raw = JSON.parse(readFileSync("public/data/agent/harness.raw.json", "utf8")).runs[0].stages[0].run

/** Every way of cutting once: after n steps, for every n. */
function allCuts(policy: Policy) {
  const out: { n: number; phase: string; end: State }[] = []
  let s = start(policy)
  for (let n = 0; s.phase !== "done"; n++, s = step(s)) out.push({ n, phase: s.phase, end: runToEnd(restart(cut(s))) })
  return out
}

describe("harness", () => {
  it("sends, call by call, the very messages that were recorded", () => {
    let s = start("log")
    let k = 0
    while (s.phase !== "done") {
      if (s.phase === "call") expect(messagesOf(s.mem), `call ${k}`).toEqual(raw.calls[k++].request.messages)
      s = step(s)
    }
    expect([k, REPLIES.length, RUNS.totalCalls]).toEqual([6, 6, 6])
  })
  it("a run without cuts books one refund of 116.62 in 6 model calls", () => {
    const s = runToEnd(start("log"))
    expect([s.modelCalls, s.refunds.map((r) => r.amount)]).toEqual([6, [116.62]])
  })
  it("logs invalid refund arguments as a tool error without booking a refund", () => {
    const s = restart(cut(runToRefund(start("log"))))
    // Replay just the pending call with a clean ledger, without changing the recording.
    const entry = structuredClone(s.mem.at(-1)!)
    if (entry.kind !== "model") throw new Error("expected refund request")
    const call = entry.reply.tool_calls![0]
    call.function.arguments = JSON.stringify({ amount: s.refunds[0].amount })
    const mem = [...s.mem.slice(0, -1), entry]
    const checked = step({ ...s, mem, disk: mem, refunds: [] })
    expect(checked.phase).toBe("logResult")
    const logged = step(checked)
    expect(logged.refunds).toEqual([])
    expect(logged.disk.at(-1)).toEqual({ kind: "tool", id: call.id, name: "create_refund", output: "缺少参数 order_id" })
    expect(messagesOf(logged.mem).at(-1)).toMatchObject({ role: "tool", tool_call_id: call.id, content: "缺少参数 order_id" })
  })
  it("cutting at every step", () => {
    for (const policy of ["none", "log", "key"] as const) for (const { end } of allCuts(policy)) expect(end.phase).toBe("done")
    const doubled = (p: Policy) => allCuts(p).filter((c) => c.end.refunds.length > 1)
    expect(doubled("log").map((c) => c.phase)).toEqual(["logResult"])
    expect(doubled("key")).toEqual([])
    expect(doubled("none").length).toBeGreaterThan(1)
    // with a log a cut costs at most one more model call
    expect(Math.max(...allCuts("log").map((c) => c.end.modelCalls))).toBe(7)
    expect(Math.max(...allCuts("key").map((c) => c.end.modelCalls))).toBe(7)
  })
  it("the case the page asks about", () => {
    const s = cut(runToRefund(start("log")))
    expect(s.refunds).toHaveLength(1)
    expect(runToEnd(restart(s)).refunds).toHaveLength(2)
    expect(runToEnd(restart(cut(runToRefund(start("key"))))).refunds).toHaveLength(1)
    const none = runToEnd(restart(cut(runToRefund(start("none")))))
    expect([none.refunds.length, none.modelCalls]).toEqual([2, 11])
  })
  it("the model's one bad call got an error back", () => {
    expect(raw.toolRuns.filter((t: { isError?: boolean }) => t.isError).map((t: { input: unknown }) => JSON.stringify(t.input))).toEqual([JSON.stringify({ expression: "round(116.622222, 2)" })])
  })
  it("lab plays", () => {
    render(<TooltipProvider><HarnessLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "每步记日志" }))
    for (const n of ["跑到退款刚办完", "拔电源", "重启", "跑完"]) fireEvent.click(screen.getByRole("button", { name: n }))
    expect(document.body.textContent).toContain("退款 2 笔")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
