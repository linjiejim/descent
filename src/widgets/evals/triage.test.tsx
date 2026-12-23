/** The recorded replies behind evals/your-evals, and the eval-building experiment. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { TriageLab, ALL_LABEL, triageNote } from "./TriageLab"
import { CALLS, FAILURES, RULE_LABEL, SIZE, STARTERS, WRONG_CATEGORY, caught, differ, output, passes, score } from "./triage"
import { MESSAGES } from "./triage-set"

afterEach(cleanup)
const every = MESSAGES.map((m) => m.id)

describe("the recorded replies", () => {
  it("thirty messages, sixty calls; full scores under the three rules", () => {
    expect(MESSAGES).toHaveLength(30)
    expect(CALLS).toBe(60)
    expect(["exact", "first", "contains"].map((r) => score("v1", every, r as never))).toEqual([13, 27, 28])
    expect(["exact", "first", "contains"].map((r) => score("v2", every, r as never))).toEqual([30, 30, 30])
  })
  it("the starters do not tell the prompts apart under the lenient rule", () => {
    expect(STARTERS).toHaveLength(SIZE)
    expect([score("v1", STARTERS, "first"), score("v2", STARTERS, "first")]).toEqual([10, 10])
    expect([score("v1", STARTERS, "exact"), score("v2", STARTERS, "exact")]).toEqual([7, 10])
    expect(differ(STARTERS, "exact")).toEqual(["p1", "p2", "p6"])
    expect(passes("exact", " 物流\n", "物流")).toBe(true)
    expect(passes("exact", "分类：物流", "物流")).toBe(false)
    expect([score("v1", STARTERS, "contains"), score("v2", STARTERS, "contains")]).toEqual([10, 10])
    expect(triageNote(STARTERS, "contains")).toContain("分不出")
    expect(differ(STARTERS, "exact").length).toBeGreaterThan(0)
  })
  it("the failures: wrong categories are exactly the three named, and each has its message", () => {
    expect([...WRONG_CATEGORY].sort()).toEqual(["a1", "o5", "p5"])
    expect(passes("exact", output("v1", "p5"), "物流")).toBe(false)
    const best = ["p1", "p5", "a1", "o5", ...STARTERS.slice(3, 9)]
    expect(best).toHaveLength(SIZE)
    for (const f of FAILURES) expect(caught(f, best, "exact"), f.id).toBe(true)
  })
})

describe("the experiment", () => {
  it("changing the rule alone separates the starters", () => {
    const { container } = render(createElement(TriageLab))
    fireEvent.click(screen.getByText(RULE_LABEL.exact))
    expect(container.textContent).toContain("7 / 10")
    expect(container.textContent).toContain("多过 3 条")
  })
  it("shows the full-pool scores on request", () => {
    const { container } = render(createElement(TriageLab))
    fireEvent.click(screen.getByText(ALL_LABEL))
    expect(container.textContent).toContain("全部 30 条：13")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})
