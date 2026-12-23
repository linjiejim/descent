/** frontier/embodied: the counts the text states, and the controls at their ends. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { EmbodiedArmLab } from "./EmbodiedArmLab"
import { score, solve, reach, type World } from "./embodied-core"

afterEach(cleanup)
const world = (w: Partial<World>): World => ({ shift: 0, longer: 0, bins: 64, looks: 0, seesHand: false, ...w })

describe("embodied", () => {
  it("the arm as drawn lands where asked", () => {
    const h = reach(solve({ x: 10, y: 20 }), 0).hand
    expect(h.x).toBeCloseTo(10)
    expect(h.y).toBeCloseTo(20)
  })
  it("looking again at the ball does not undo a shifted camera; seeing the hand too does", () => {
    expect(score(world({})).touched).toBe(100)
    expect(score(world({ shift: 4 })).touched).toBe(0)
    expect(score(world({ shift: 4, looks: 4 })).touched).toBe(0)
    expect(score(world({ shift: 4, looks: 4, seesHand: true })).touched).toBe(100)
  })
  it("a longer forearm, and coarse bins", () => {
    expect(score(world({ longer: 0.1 })).touched).toBeLessThan(20)
    expect(score(world({ longer: 0.1, looks: 4, seesHand: true })).touched).toBeGreaterThan(90)
    expect(score(world({ bins: 16, looks: 4, seesHand: true })).touched).toBeLessThan(50)
  })
  it("controls at both ends", () => {
    const a = render(<EmbodiedArmLab />)
    for (const s of screen.getAllByRole("slider") as HTMLInputElement[])
      for (const v of [s.min, s.max]) {
        fireEvent.change(s, { target: { value: v } })
        expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
      }
    for (const name of ["动一次就完", "再看球，改 4 次", "球和手都看，改 4 次", "16", "256", "看下一次修正", "换一个球"]) {
      fireEvent.click(screen.getByRole("button", { name }))
      expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
    }
  })
})
