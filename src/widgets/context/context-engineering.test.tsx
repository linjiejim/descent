import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { BUDGET, ContextEngineeringLab } from "./ContextEngineeringLab"
import { COMBOS, ENOUGH, RUNS, judge, runOf, tally } from "./context-engineering-core"

describe("context/context-engineering record", () => {
  it("has one reply for every combination, none cut off, all in the asked format", () => {
    expect(RUNS.totalCalls).toBe(32)
    for (const c of COMBOS) {
      expect(runOf(c).finish).toBe("stop")
      expect(["能退", "不能退", "不确定"]).toContain(judge(c).verdict)
    }
  })
  it("says what the page says", () => {
    expect(tally(ENOUGH)).toMatchObject({ n: 8, ok: 6, wrong: 2 })
    expect(ENOUGH.filter((c) => !judge(c).ok)).toEqual(["11101", "11111"])
    expect([judge("01100").verdict, judge("00100").unsure, judge("10000").unsure]).toEqual(["不能退", true, true])
    expect(COMBOS.filter((c) => judge(c).ok).every((c) => ENOUGH.includes(c))).toBe(true)
    expect(runOf("10100").input).toBeLessThanOrEqual(BUDGET)
  })
  it("answers unsure whenever the order or every policy is missing", () => {
    const short = COMBOS.filter((c) => !(c[2] === "1" && (c[0] === "1" || c[1] === "1")))
    expect([short.length, short.filter((c) => judge(c).unsure).length]).toEqual([20, 20])
  })
  it("sends what is switched on", () => {
    const { container } = render(<ContextEngineeringLab />)
    fireEvent.click(screen.getByRole("button", { name: /退货政策（新）/ }))
    fireEvent.click(screen.getByRole("button", { name: /订单记录/ }))
    fireEvent.click(screen.getByRole("button", { name: "发出去" }))
    expect(container.textContent).toContain("两项都对")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})
