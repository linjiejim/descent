/** The scores evals/benchmarks quotes, and its case file played to the end. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { BenchmarksLab, NEXT_LABEL, REVEAL_LABEL, verdict } from "./BenchmarksLab"
import { BUDGET, CASES, EXAM, EXAMPLE, FRESH, N, PROBE_LABEL, contaminated, model, probe, score, type ModelId } from "./benchmarks"

afterEach(cleanup)

const scores = (id: ModelId) => [score(id, "exam-plain"), score(id, "exam-reworded"), score(id, "fresh-plain")]

describe("benchmarks numbers", () => {
  it("the scores in the facts file", () => {
    expect(N).toBe(100)
    expect(FRESH).toHaveLength(N)
    expect(EXAMPLE).toEqual({ q: "30+31=", reworded: "30加31得" })
    expect([...EXAM, ...FRESH].flat().every((x) => Number.isInteger(x) && x >= 0 && x <= 99)).toBe(true)
    expect([EXAM, FRESH].map((paper) => paper.filter(([a, b]) => Math.min(a, b) < 10).length)).toEqual([19, 20])
    expect(scores("top")).toEqual([97, 98, 96])
    expect(scores("big")).toEqual([89, 89, 89])
    expect(scores("mid")).toEqual([76, 73, 70])
    expect(scores("small")).toEqual([69, 69, 71])
    expect(scores("leak-plain")).toEqual([97, 90, 76])
    expect(scores("leak-both")).toEqual([97, 97, 72])
  })
  it("each case has one contaminated card, and only it read the exam", () => {
    for (const c of CASES) {
      expect(c.cards.filter(contaminated)).toHaveLength(1)
      for (const id of c.cards) expect(model(id).examInTraining).toBe(contaminated(id) ? N : 0)
    }
  })
  it("probes and verdicts", () => {
    expect(probe(CASES[0], "leak-plain", "dup")).toContain("没有公开")
    expect(probe(CASES[0], "mid", "dup")).toContain("0 / 100")
    expect(verdict(CASES[1], 2)).toContain("掺水的是甲，不是丙")
  })
})

describe("benchmarks lab", () => {
  it("spends the budget, reveals, moves to the second case", () => {
    const { container } = render(createElement(BenchmarksLab))
    for (const p of ["dup", "reword", "fresh"] as const) fireEvent.click(screen.getByRole("button", { name: PROBE_LABEL[p] }))
    expect(container.textContent).toContain(`还能取证 ${BUDGET - 3} 次`)
    fireEvent.click(screen.getByText(REVEAL_LABEL))
    expect(container.textContent).toContain("掺水的是丁")
    fireEvent.click(screen.getByText(NEXT_LABEL))
    expect(container.textContent).toContain(`还能取证 ${BUDGET} 次`)
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})
