/** agent/planning: each puzzle has one answer, and the page's numbers are the recorded ones. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { PlanningCatchLab } from "./PlanningCatchLab"
import { PlanningRunsLab } from "./PlanningRunsLab"
import { CHECK, PUZZLES, RUNS, TABLE, VARIANTS, outcome, trialOf } from "./planning-core"
import { PLANTED, broken, readAnswer, solutions } from "./planning-shop"

describe("planning puzzles", () => {
  it("have exactly one answer each, and each planted answer breaks exactly one rule", () => {
    for (const p of PUZZLES) {
      expect(solutions(p), p.id).toHaveLength(1)
      expect(broken(p, PLANTED[p.id]), p.id).toHaveLength(1)
    }
  })
  it("the judge's verdicts follow from the recorded answers", () => {
    for (const t of RUNS.trials) expect(broken(PUZZLES.find((p) => p.id === t.case)!, readAnswer(t.answer)).length === 0, `${t.variant}/${t.case}`).toBe(t.ok)
  })
  it("totals", () => {
    expect(RUNS.totalCalls + CHECK.totalCalls).toBe(58)
    expect(TABLE.map((r) => [r.right, r.calls])).toEqual([[2, 5], [3, 10], [3, 10], [4, 14], [3, 9]])
  })
  it("every miss in the first recording is a cut-off", () => {
    for (const v of VARIANTS) for (const p of PUZZLES) expect(outcome(v.id, p.id), `${v.id}/${p.id}`).not.toBe("错")
    expect(PUZZLES.filter((p) => !trialOf("direct", p.id).ok).map((p) => p.id)).toEqual(["box4", "box5", "queue"])
  })
  it("who notices the planted answers", () => {
    const n = (v: string) => CHECK.trials.filter((t) => t.variant === v && t.ok).length
    expect([n("self"), n("other")]).toEqual([5, 4])
  })
  it("labs play", () => {
    render(<TooltipProvider><PlanningCatchLab /><PlanningRunsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    fireEvent.click(screen.getByRole("button", { name: "直接做，四样礼盒：截断" }))
    expect(document.body.textContent).toContain("被切断")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
