import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { SCALE_NUMBERS } from "./ScaleNum"
import { ScaleBudgetLab } from "./ScaleBudgetLab"
import { DATA, WIDTHS, best, fit, loss, pointOf } from "./scale-core"

describe("pretraining/scale", () => {
  it("has seven sizes at each of three budgets", () => {
    expect(DATA.points.length).toBe(21)
    expect(WIDTHS.length).toBe(7)
  })

  it("the text's claims hold: the best size grows with the budget, and the big budget goes down then up", () => {
    expect(best(0).params).toBeLessThan(best(1).params)
    expect(best(1).params).toBeLessThan(best(2).params)
    expect(best(2).tokens).toBeGreaterThan(best(0).tokens)
    expect(loss(pointOf(2, 96))).toBeGreaterThan(loss(best(2)) + 0.3)
    expect(loss(pointOf(2, 8))).toBeGreaterThan(loss(best(2)) + 0.2)
    expect(SCALE_NUMBERS.big).toBe("5.1 万")
  })

  it("the fit is finite", () => {
    const f = fit()
    expect(f.rmse).toBeLessThan(0.15)
  })

  it("every button shows numbers", () => {
    const { container, getAllByRole } = render(<ScaleBudgetLab />)
    for (const b of getAllByRole("button")) {
      if (/重来/.test(b.textContent ?? "")) continue
      fireEvent.click(b)
      expect(container.textContent).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
