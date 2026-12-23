/** agent-systems/agent-evals: the numbers the page rests on. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { AgentEvalsLab } from "./AgentEvalsLab"
import { CAPS, RUNS, amountDue, calculation, stats, trials, wilson } from "./agent-evals-core"

describe("agent-evals", () => {
  it("has the recorded counts", () => {
    expect(amountDue()).toBe(Number(/应付[：:]\s*\**\s*([\d.]+)/.exec(trials("plain")[0].answer)![1]))
    expect([stats("plain").ok, stats("calc").ok]).toEqual([10, 1])
    expect(trials("calc")[0].ok).toBe(true)
    for (const t of trials("calc").slice(1)) expect([t.modelCalls, t.said]).toEqual([CAPS.calc, null])
    expect([stats("calc").calls, stats("plain").calls]).toEqual([40, 20])
    expect(stats("plain").ok - stats("calc").ok).toBe(9)
    expect(RUNS.totalCalls).toBe(60)
    expect(RUNS.temperature).toBe(1)
  })
  it("shows each pending request and preserves failed tool results", () => {
    const pending = trials("calc").slice(1).map((t) => calculation(t.steps.at(-1)!.calls[0]))
    expect(pending[0]).toContain("468.7+146")
    expect(pending.filter((s) => /^（[^）]+），已到调用上限，未执行$/.test(s) && !s.includes("undefined"))).toHaveLength(9)
    expect(calculation({ input: { expression: "x" }, output: "算不了" })).toBe("（x） → 算不了")
  })
  it("gives a sane interval at both ends", () => {
    for (const [k, n] of [[0, 1], [1, 1], [10, 10]]) for (const x of wilson(k, n)) expect(x >= 0 && x <= 1).toBe(true)
    expect(wilson(1, 1)[0]).toBeLessThan(0.3)
  })
  it("plays a round", () => {
    render(<TooltipProvider><AgentEvalsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "猜方案甲更稳" }))
    fireEvent.click(screen.getByRole("button", { name: "交卷，看十次" }))
    expect(document.body.textContent).toContain("实际 1 / 10")
    fireEvent.click(screen.getByRole("button", { name: "换一个抽取顺序" }))
    expect(document.body.textContent).toContain("当前轨迹来自第 6 次录制")
    expect(screen.getByRole("button", { name: "第 6 次运行" }).getAttribute("aria-pressed")).toBe("true")
    expect(document.body.textContent).toContain("这 1 次里对了 0 次")
    expect(document.body.textContent).toContain("已到调用上限，未执行")
    expect(document.body.textContent).not.toContain("undefined")
    expect(document.body.textContent).not.toContain("NaN")
    const slider = screen.getByRole("slider")
    fireEvent.change(slider, { target: { value: "4" } })
    fireEvent.click(screen.getByRole("button", { name: "第 1 次运行" }))
    expect(document.body.textContent).toContain("当前轨迹来自第 1 次录制")
    fireEvent.change(slider, { target: { value: "1" } })
    expect(document.body.textContent).toContain("当前轨迹来自第 6 次录制")
    fireEvent.click(screen.getByRole("button", { name: /方案乙：只能查资料/ }))
    expect(document.body.textContent).toContain("当前轨迹来自第 6 次录制")
    expect(document.body.textContent).toContain("这 1 次里对了 1 次")
    cleanup()
  })
})
