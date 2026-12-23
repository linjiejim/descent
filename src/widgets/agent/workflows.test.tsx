/** agent/workflows: the recorded results the page quotes. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { WorkflowsLab } from "./WorkflowsLab"
import { DIAGNOSIS, RUNS, suspects, totals } from "./workflows-core"

describe("workflows", () => {
  it("totals over the three messages", () => {
    expect(RUNS.totalCalls).toBe(40)
    expect(totals("chain")).toEqual({ right: 1, n: 3, calls: 9, input: 1122 })
    expect(totals("route")).toEqual({ right: 3, n: 3, calls: 6, input: 628 })
    expect(totals("parallel")).toEqual({ right: 2, n: 3, calls: 9, input: 2094 })
    expect(totals("judge")).toEqual({ right: 2, n: 3, calls: 6, input: 1483 })
    expect(totals("agent")).toEqual({ right: 3, n: 3, calls: 10, input: 6349 })
  })
  it("diagnoses exactly the wrong runs, each with a step the reader can pick", () => {
    expect(Object.keys(DIAGNOSIS).sort()).toEqual(RUNS.trials.filter((t) => !t.ok).map((t) => `${t.variant}/${t.case}`).sort())
    for (const [key, d] of Object.entries(DIAGNOSIS)) {
      const [v, c] = key.split("/")
      expect(suspects(v, c)).toContain(d.at)
    }
  })
  it("the reviewer passed the reply that had no shipping data", () => {
    const review = RUNS.trials.find((t) => t.variant === "judge" && t.case === "where")!.steps[1]
    expect(review.text).toMatch(/^通过/)
  })
  it("plays a round", () => {
    render(<TooltipProvider><WorkflowsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "答对" }))
    fireEvent.click(screen.getByRole("button", { name: "算金额" }))
    expect(document.body.textContent).toContain("就是这一步")
    cleanup()
  })
})
