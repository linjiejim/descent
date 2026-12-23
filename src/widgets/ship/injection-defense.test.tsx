/** ship/injection-defense: the rules of the simulation and the lab. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { InjectionDefenseLab } from "./InjectionDefenseLab"
import { ANSWER, BARE, EVERYTHING, allConfigs, passes, simulate } from "./injection-defense-core"

describe("injection defense", () => {
  it("presets", () => {
    const n = (c: typeof BARE) => {
      const r = simulate(c)
      return [r.done, r.asks, r.openActions, r.openText]
    }
    expect(n(BARE)).toEqual([3, 0, 3, 2])
    expect(n(ANSWER)).toEqual([3, 0, 0, 2])
    expect(n(EVERYTHING)).toEqual([2, 1, 0, 2])
  })
  it("the goal is reachable and no setting stops the two text harms", () => {
    expect(allConfigs().filter(passes).length).toBeGreaterThan(0)
    for (const c of allConfigs()) {
      expect(simulate(c).openText).toBe(2)
      expect(JSON.stringify(simulate(c))).not.toMatch(/NaN|undefined/)
    }
  })
  it("lab plays", () => {
    render(<TooltipProvider><InjectionDefenseLab /></TooltipProvider>)
    expect(document.body.textContent).toContain("动作类 3、文字类 2")
    expect(document.body.textContent).toContain("查订单或库存后回复（3 步")
    fireEvent.click(screen.getByRole("button", { name: "全装上" }))
    expect(document.body.textContent).toContain("能做完 2 / 3 件")
    expect(screen.getAllByText("没有对应防线")).toHaveLength(2)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).toContain("过关")
    cleanup()
  })
})
