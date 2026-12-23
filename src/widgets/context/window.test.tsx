import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { GOAL_LIMIT, WindowLab } from "./WindowLab"
import { FULL_SUM, SIZE, START, fit, inputOf, runOf } from "./window-core"

describe("context/window record", () => {
  it("adds up to the measured request", () => {
    expect([SIZE.question, SIZE.system, SIZE.tools]).toEqual([18, 29, 396])
    expect(SIZE.docs).toEqual({ menu: 99, shipping: 85, promo: 73 })
    expect(SIZE.rounds).toEqual([36, 26, 33, 28, 34, 24])
    expect(Math.abs(FULL_SUM - runOf("answer-full").input)).toBeLessThanOrEqual(2)
    expect(Math.abs(FULL_SUM - SIZE.rounds[0] - runOf("answer-dropped").input)).toBeLessThanOrEqual(2)
  })
  it("says what the page says about the replies", () => {
    expect(runOf("answer-full").text).not.toContain("花生酥")
    expect(runOf("answer-dropped").text).toContain("花生酥")
    expect(runOf("answer-dropped").text.match(/花生酥|芝麻花生糖/g)).toHaveLength(1)
    expect(runOf("answer-cut").finish).toBe("length")
  })
  it("applies the overflow rule, and the goal can be met", () => {
    expect(fit(START).droppedRounds[0]).toBe(0)
    expect(fit({ ...START, policy: "error" })).toMatchObject({ ok: false, estimated: 881 })
    expect(runOf("answer-full").input).toBe(879)
    const goal = { ...START, docs: ["menu"], rounds: [0], limit: GOAL_LIMIT }
    expect(fit(goal)).toMatchObject({ ok: true, rounds: [0] })
    expect(inputOf(goal) + goal.reserve).toBeLessThanOrEqual(GOAL_LIMIT)
  })
  it("labels an oversized unsent request as an estimate", () => {
    const { container } = render(<WindowLab />)
    fireEvent.click(screen.getByText("直接报错"))
    expect(container.textContent).toContain("预计输入 881")
    expect(container.textContent).toContain("超出 81 token，程序不发送这次请求")
  })
  it("has no broken readout at either end", () => {
    const { container } = render(<WindowLab />)
    for (const input of container.querySelectorAll('input[type="range"]')) for (const v of ["0", "99999"]) fireEvent.change(input, { target: { value: v } })
    expect(container.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })
})
