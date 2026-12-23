/** agent/workflows: the recorded results the page quotes. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { gradeReply } from "./workflows-shop"
import { WorkflowsLab } from "./WorkflowsLab"
import { DIAGNOSIS, RUNS, suspects, totals } from "./workflows-core"

describe("workflows", () => {
  it("requires both the transfer centre and the arrival date", () => {
    expect(gradeReply("where", "在杭州转运中心").ok).toBe(false)
    expect(gradeReply("where", "预计 12 月 26 日送达").ok).toBe(false)
    expect(gradeReply("where", "在杭州，预计12月26日到").ok).toBe(false)
    expect(gradeReply("where", "预计12月26日到。\n目前在杭州转运中心").ok).toBe(true)
  })
  it("locates the tea matching failure after extraction", () => {
    const run = RUNS.trials.find((t) => t.variant === "chain" && t.case === "one-jar")!
    expect(JSON.parse(run.steps[0].text)).toEqual({ order_id: "DD-20481", item: "一罐茶" })
    expect(run.steps[1].text).toMatch(/一罐茶.*对应哪件商品/)
    expect(DIAGNOSIS["chain/one-jar"].at).toBe(run.steps[1].stage)
  })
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
