/** agent/planning: each puzzle has one answer, and the page's numbers are the recorded ones. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { readFileSync } from "node:fs"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { PlanningCatchLab } from "./PlanningCatchLab"
import { PlanningRunsLab } from "./PlanningRunsLab"
import { CAPS, CAP, CAP_LOW, CHECK, PUZZLES, RECORDS, VARIANTS, firstOutputs, outcome, tableAt, trialOf } from "./planning-core"
import { PLANTED, broken, readAnswer, solutions } from "./planning-shop"

describe("planning puzzles", () => {
  it("have exactly one answer each, and each planted answer breaks exactly one rule", () => {
    for (const p of PUZZLES) {
      expect(solutions(p), p.id).toHaveLength(1)
      expect(broken(p, PLANTED[p.id]), p.id).toHaveLength(1)
    }
  })
  it("the judge's verdicts follow from the recorded answers", () => {
    for (const cap of CAPS) for (const t of RECORDS[cap].trials) expect(broken(PUZZLES.find((p) => p.id === t.case)!, readAnswer(t.answer)).length === 0, `${cap} ${t.variant}/${t.case}`).toBe(t.ok)
  })
  it("totals", () => {
    expect(RECORDS[CAP].totalCalls + CHECK.totalCalls).toBe(52)
    expect(tableAt(CAP).map((r) => [r.right, r.calls, r.output])).toEqual([[5, 5, 7380], [5, 10, 9740], [5, 10, 10723], [5, 11, 9074], [5, 6, 11889]])
    expect(tableAt(CAP_LOW).map((r) => [r.right, r.calls])).toEqual([[2, 5], [3, 10], [3, 10], [4, 14], [3, 9]])
  })
  it("every miss at the low cap is a cut-off", () => {
    for (const v of VARIANTS) for (const p of PUZZLES) expect(outcome(v.id, p.id, CAP_LOW), `${v.id}/${p.id}`).not.toBe("错")
    expect(PUZZLES.filter((p) => !trialOf("direct", p.id, CAP_LOW).ok).map((p) => p.id)).toEqual(["box4", "box5", "queue"])
  })
  it("one request, four tries, different endings", () => {
    expect(firstOutputs("box5")).toEqual([1830, 4096, 2990, 4096])
    const reqs = JSON.parse(readFileSync("public/data/agent/planning.raw.json", "utf8")).runs.filter((r: any) => r.case === "box5" && r.variant !== "plan")
    expect(new Set(reqs.map((r: any) => JSON.stringify(r.stages[0].run.calls[0].request))).size).toBe(1)
  })
  it("both review prompts include the entire first response, even when cut off", () => {
    for (const cap of CAPS) {
      const file = cap === CAP ? "planning.raw.json" : "planning-1024.raw.json"
      const { runs } = JSON.parse(readFileSync(`public/data/agent/${file}`, "utf8"))
      for (const v of ["self", "other"]) for (const p of PUZZLES) {
        const run = runs.find((r: { variant: string; case: string }) => r.variant === v && r.case === p.id)
        const review = run.stages[1].run.calls[0].request
        expect(review.model).toBe(run.stages[0].run.calls[0].request.model)
        expect(review.messages.at(-1).content).toContain(trialOf(v, p.id, cap).steps[0].text)
      }
    }
    expect(PUZZLES.filter((p) => trialOf("program", p.id).modelCalls > 1).map((p) => p.id)).toEqual(["box5"])
  })
  it("the reviewer rejected a right answer for a tea it did not contain", () => {
    const t = trialOf("other", "box5")
    expect(t.steps[1].text.startsWith("不通过")).toBe(true)
    expect(t.steps[1].text).toContain("己和辛")
    expect(readAnswer(t.steps[0].text)).not.toContain("辛")
    expect(broken(PUZZLES[1], readAnswer(t.steps[0].text))).toEqual([])
  })
  it("who notices the planted answers", () => {
    const n = (v: string) => CHECK.trials.filter((t) => t.variant === v && t.ok).length
    expect([n("self"), n("other")]).toEqual([5, 4])
  })
  it("labs play", () => {
    render(<TooltipProvider><PlanningCatchLab /><PlanningRunsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    fireEvent.click(screen.getByRole("button", { name: "上限 1024 token" }))
    fireEvent.click(screen.getByRole("button", { name: "直接做，四样礼盒：截断" }))
    expect(document.body.textContent).toContain("被切断")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
