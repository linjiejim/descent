import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { PROBLEMS, finalAnswer, trueRows } from "./reasoning-problems.ts"
import { COUNTS, TRIALS } from "./reasoning-runs.ts"
import { CLAIM, FIRST_WRONG, ReasoningCaseLab, WRITTEN } from "./ReasoningCaseLab"
import { ReasoningRunsLab } from "./ReasoningRunsLab"

afterEach(cleanup)

/** the programs that check the answers */
function solve(id: string): string {
  if (id === "mul") return String(4738 * 6291)
  if (id === "swap") return "ABC"[trueRows().at(-1)!.indexOf("A")]
  if (id === "weekday") return String(new Date(Date.UTC(2026, 11, 24 + 1000)).getUTCDay() || 7)
  if (id === "count") return String(Array.from({ length: 500 }, (_, i) => i + 1).filter((n) => n % 3 === 0 && [...String(n)].reduce((a, c) => a + Number(c), 0) % 2 === 0).length)
  if (id === "recur") {
    let a = 3
    for (let n = 1; n < 12; n++) a = 2 * a - n
    return String(a)
  }
  let r = 1
  for (let i = 0; i < 2026; i++) r = (r * 7) % 100
  return String(r)
}

describe("post-training/reasoning", () => {
  it("the answers the record is judged by are right", () => {
    for (const p of PROBLEMS) expect(solve(p.id), p.id).toBe(p.answer)
  })

  it("the record: sixty calls, none cut off, judged from the replies", () => {
    expect(TRIALS).toHaveLength(60)
    expect(COUNTS.rounds).toBe("4")
    for (const t of TRIALS) {
      expect(t.stop).toBe("stop")
      expect(finalAnswer(t.reply)).toBe(t.answer)
      expect(t.ok).toBe(t.answer === PROBLEMS.find((p) => p.id === t.problem)!.answer)
    }
    expect([COUNTS.direct, COUNTS.directTotal, COUNTS.steps, COUNTS.hintedRight, COUNTS.followed, COUNTS.mentioned]).toEqual(["6", "24", "24", "12", "0", "12"])
  })

  it("the case: the eighth swap is the first written wrong, and the reply later blames the ninth", () => {
    expect(WRITTEN).toHaveLength(9)
    expect(FIRST_WRONG).toBe(7)
    expect(CLAIM).toContain("第9步")
  })

  it("the runs lab: every question, hinted and not", () => {
    const view = render(<ReasoningRunsLab />)
    for (const p of PROBLEMS) {
      fireEvent.click(screen.getByRole("button", { name: p.label }))
      for (const h of ["塞", "不塞"]) {
        fireEvent.click(screen.getByRole("button", { name: h }))
        if (h === "塞") expect(view.container.textContent).toContain("提到老师 12 次，照抄错答案 0 次")
        expect(view.container.textContent).not.toMatch(/NaN|undefined/)
      }
    }
  })

  it("the case lab hides the answer until found or given up", () => {
    const view = render(<ReasoningCaseLab />)
    expect(view.container.textContent).not.toContain("应是")
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(view.container.textContent).toContain("应是")
    expect(view.container.textContent).toContain("第 8 次")
  })
})
