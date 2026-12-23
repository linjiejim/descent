/** agent/agent-context: every pick was recorded, and the page's numbers follow from the hand grading. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { AgentContextLab } from "./AgentContextLab"
import { BEST_PICK, MEMO, PICKS, RUNS, gradeOf, scoreOf, trialOf } from "./agent-context-core"

describe("agent-context", () => {
  it("has a recording for every choice of three", () => {
    expect(PICKS).toHaveLength(10)
    expect(RUNS.totalCalls).toBe(49)
    expect(RUNS.trials).toHaveLength(48)
  })
  it("scores", () => {
    expect(PICKS.map(scoreOf)).toEqual([2, 2, 2, 2, 2, 2, 1, 0, 2, 1])
    expect([BEST_PICK, scoreOf("model"), scoreOf("full")]).toEqual([2, 2, 4])
  })
  it("the facts the page states about single answers", () => {
    expect(gradeOf("ADE", "day")).toBe("答错")
    expect(gradeOf("CDE", "total")).toBe("答对")
    expect(gradeOf("CDE", "sweet")).toBe("没答出")
    expect(MEMO).toContain("周四")
    expect(gradeOf("model", "day")).toBe("没答出")
    expect(gradeOf("BDE", "peanut")).toBe("答错")
    expect(trialOf("BDE", "peanut").answer.startsWith("可以")).toBe(true)
    expect(MEMO).not.toContain("气泡水")
    expect(gradeOf("model", "total")).toBe("没答出")
  })
  it("plays", () => {
    render(<TooltipProvider><AgentContextLab /></TooltipProvider>)
    for (const l of [/开头的要求/, /问过甜心铺/, /中途改口/]) fireEvent.click(screen.getByRole("button", { name: l }))
    fireEvent.click(screen.getByRole("button", { name: /交给下一步/ }))
    expect(document.body.textContent).toContain("答对 2 / 4")
    for (const l of ["看模型压的备忘", "看五条全留", "直接看 10 种留法"]) fireEvent.click(screen.getByRole("button", { name: l }))
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
