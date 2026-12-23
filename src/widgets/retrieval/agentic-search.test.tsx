/** retrieval/agentic-search: the tools the reader has are the tools the recorded agent had. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import raw from "../../../public/data/retrieval/agentic-search.raw.json"
import { AgenticSearchLab } from "./AgenticSearchLab"
import { grade } from "./rag-handbook"
import { answerPrompt } from "./rag-pipeline"
import { CASE_IDS, MAX_CALLS, TOOL_DEFS, pipelinePassages, runTool } from "./agentic-search-tools"
import { RUNS, okOf, totals, trialOf } from "./agentic-search-core"
import { itemOf } from "./rag-handbook"

describe("agentic search", () => {
  it("does not take 「无法回答」 for a no", () => {
    expect(grade("wednesday", "资料里没有提到还工具的时间安排，无法回答。").ok).toBe(false)
    expect(grade("wednesday", "不能，周三 14:00 才开门。").ok).toBe(true)
    expect(grade("count", "资料里没有说明，无法确定能否同时借。").ok).toBe(false)
  })
  it("rejects longer numbers and decimal suffixes", () => {
    expect(grade("drill", "押金 1200 元，借 3 天").ok).toBe(false)
    expect(grade("drill", "押金 200 元，借 13 天").ok).toBe(false)
    expect(grade("generator", "借 12 天，不能续借").ok).toBe(false)
    expect(grade("saw", "16 元").ok).toBe(false)
    expect(grade("saw", "0.6 元").ok).toBe(false)
    expect(grade("late", "120 元").ok).toBe(false)
  })
  it("checks each fee separately unless explicitly waived together", () => {
    for (const answer of ["免年费，押金要交", "年费要交，押金免", "年费免，押金要交", "年费免，押金没说"])
      expect(grade("senior", answer).ok).toBe(false)
    for (const answer of ["年费和押金都免", "年费免，押金也免", "免年费，不用交押金"])
      expect(grade("senior", answer).ok).toBe(true)
  })
  it("recorded runs match the page's tools and pipeline", () => {
    for (const run of raw.runs) {
      const first = run.stages[0].run.calls[0].request as any
      if (run.variant === "fixed") expect(first.messages.at(-1).content).toBe(answerPrompt(itemOf(run.case).text, pipelinePassages(itemOf(run.case).text)))
      else {
        expect(first.tools.map((t: any) => t.function.description)).toEqual(TOOL_DEFS.map((t) => t.description))
        for (const t of run.stages[0].run.toolRuns) expect(t.output).toBe(runTool(t.name, t.input).output)
        expect(run.stages[0].run.calls.length).toBeLessThanOrEqual(MAX_CALLS)
      }
    }
    expect(RUNS.totalCalls).toBeLessThanOrEqual(60)
    expect(JSON.stringify(raw)).not.toContain('"finish_reason":"length"')
  })
  it("totals", () => {
    expect(totals("fixed")).toMatchObject({ right: 5, n: 9, modelCalls: 9, toolCalls: 0 })
    expect(totals("agent")).toMatchObject({ right: 9, modelCalls: 28 })
    expect(CASE_IDS.filter((id) => !okOf(trialOf("fixed", id)))).toEqual(["drill", "senior", "count", "wednesday"])
    expect(totals("agent").input / totals("fixed").input).toBeGreaterThan(8)
  })
  it("plays a round", () => {
    render(<TooltipProvider><AgenticSearchLab /></TooltipProvider>)
    const box = screen.getByRole("textbox", { name: "搜索词" })
    for (const q of ["帐篷帐", "电钻 押金"]) {
      fireEvent.change(box, { target: { value: q } })
      fireEvent.click(screen.getByRole("button", { name: "搜索" }))
    }
    fireEvent.click(screen.getAllByRole("button", { name: "打开" })[0])
    expect(document.body.textContent).toContain("你用了 3 步（搜索 2 次，打开 1 段）")
    fireEvent.change(screen.getByRole("textbox", { name: "你的答案" }), { target: { value: "押金 200 元，借 3 天" } })
    fireEvent.click(screen.getByRole("button", { name: "交卷" }))
    expect(document.body.textContent).toContain("你的答案匹配了标准答案的要点")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
