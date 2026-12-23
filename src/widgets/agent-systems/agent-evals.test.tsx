/** agent-systems/agent-evals: the numbers the page rests on. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { AgentEvalsLab } from "./AgentEvalsLab"
import { CAPS, RUNS, amountDue, stats, trials, wilson } from "./agent-evals-core"

describe("agent-evals", () => {
  it("has the recorded counts", () => {
    expect(amountDue()).toBe(Number(/应付[：:]\s*\**\s*([\d.]+)/.exec(trials("plain")[0].answer)![1]))
    expect([stats("plain").ok, stats("calc").ok]).toEqual([10, 1])
    expect(trials("calc")[0].ok).toBe(true)
    for (const t of trials("calc").slice(1)) expect([t.modelCalls, t.said]).toEqual([CAPS.calc, null])
    expect(RUNS.totalCalls).toBe(60)
    expect(RUNS.temperature).toBe(1)
  })
  it("gives a sane interval at both ends", () => {
    for (const [k, n] of [[0, 1], [1, 1], [10, 10]]) for (const x of wilson(k, n)) expect(x >= 0 && x <= 1).toBe(true)
    expect(wilson(1, 1)[0]).toBeLessThan(0.3)
  })
  it("plays a round", () => {
    render(<TooltipProvider><AgentEvalsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "交卷，看十次" }))
    expect(document.body.textContent).toContain("实际 1 / 10")
    fireEvent.click(screen.getByRole("button", { name: "换一个抽取顺序" }))
    expect(document.body.textContent).not.toContain("NaN")
    cleanup()
  })
})
