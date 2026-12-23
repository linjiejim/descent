/** agent/tool-design: the numbers the page and the film quote are the recorded ones. */
import { fireEvent, render, screen, cleanup } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import raw from "../../../public/data/agent/tool-design.raw.json"
import { ToolDesignLab } from "./ToolDesignLab"
import { CASES, RUNS, firstPick, totals } from "./tool-design-core"
import { kindOf, toolsOf } from "./tool-design-shop"

describe("tool design", () => {
  it("was recorded with the tool lists the page shows, in 44 calls", () => {
    expect(RUNS.totalCalls).toBe(44)
    for (const run of raw.runs) {
      const sent = (run.stages[0].run.calls[0].request as any).tools.map((t: any) => t.function.description)
      expect(sent).toEqual(toolsOf(run.variant.startsWith("vague") ? "vague" : "clear").map((t) => t.description))
    }
  })
  it("totals", () => {
    expect(totals("vague-long")).toEqual({ n: 5, firstRight: 3, answered: 4, calls: 12, input: 10222 })
    expect(totals("vague-short")).toEqual({ n: 5, firstRight: 3, answered: 4, calls: 12, input: 6941 })
    expect(totals("clear-long")).toEqual({ n: 5, firstRight: 5, answered: 5, calls: 10, input: 7904 })
    expect(totals("clear-short")).toEqual({ n: 5, firstRight: 5, answered: 5, calls: 10, input: 6588 })
  })
  it("the two misses with vague tools are refund and stock", () => {
    const wrong = CASES.filter((c) => kindOf(firstPick("vague", "long", c.id)) !== c.id).map((c) => c.id)
    expect(wrong).toEqual(["refund", "stock"])
  })
  it("plays a round", () => {
    render(<TooltipProvider><ToolDesignLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "直接看记录" }))
    expect(document.body.textContent).toContain("3 次调用用完")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
