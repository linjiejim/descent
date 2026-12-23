/** agent/tool-design: the numbers the page and the film quote are the recorded ones. */
import { fireEvent, render, screen, cleanup } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import raw from "../../../public/data/agent/tool-design.raw.json"
import { ToolDesignLab } from "./ToolDesignLab"
import { CASES, RUNS, firstInputs, firstPick, totals } from "./tool-design-core"
import { kindOf, toolsOf } from "./tool-design-shop"

describe("tool design", () => {
  it("was recorded with the tool lists the page shows, in 44 calls", () => {
    expect(RUNS.totalCalls).toBe(44)
    for (const run of raw.runs) {
      const sent = (run.stages[0].run.calls[0].request as any).tools.map((t: any) => t.function.description)
      expect(sent).toHaveLength(5)
      expect(sent).toEqual(toolsOf(run.variant.startsWith("vague") ? "vague" : "clear").map((t) => t.description))
    }
  })
  it("counts the whole first request separately for each question", () => {
    for (const size of ["long", "short"] as const) {
      const inputs = CASES.map((c) => firstInputs(c.id, size))
      expect(inputs.map((x) => x.vague)).toEqual([495, 497, 496, 506, 498])
      expect(inputs.map((x) => x.clear)).toEqual([612, 614, 613, 623, 615])
      expect(inputs.every((x) => x.extra === 117)).toBe(true)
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
    expect(document.body.textContent).toContain("3 次模型调用用完")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    expect(document.body.textContent).toContain("参数：id（编号）")
    fireEvent.click(screen.getByRole("button", { name: "清楚" }))
    expect(document.body.textContent).toContain("参数：product_name（商品名称，例如 正山小种 100g）")
    cleanup()
  })
})
