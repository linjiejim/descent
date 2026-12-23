/** frontier/beyond-attention: the trained numbers the page states, and both controls at their ends. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BeyondAttentionCostLab } from "./BeyondAttentionCostLab"
import { BeyondAttentionRecallLab } from "./BeyondAttentionRecallLab"
import { CHANCE, DATA, KINDS, MILLION, NS, accuracies, kept, stepCost } from "./beyond-attention-core"

afterEach(cleanup)

describe("beyond-attention", () => {
  it("the accuracies the page and the guess state", () => {
    expect(DATA.runs).toHaveLength(6)
    expect(CHANCE).toBe(0.0625)
    expect(accuracies("linear4", 64)).toEqual([0.356, 0.385])
    for (const a of accuracies("linear4", 4)) expect(a).toBeGreaterThan(0.95)
    for (const n of NS) expect(accuracies("soft", n)).toEqual([1, 1])
  })
  it("the state does not grow, the cache does", () => {
    expect(kept("soft", MILLION)).toBe(256_000_000)
    expect(stepCost("linear16", 64)).toBe(4224)
    expect(stepCost("linear4", 64)).toBe(1056)
    expect(kept("linear16", 100)).toBe(kept("linear16", 1_000_000))
    expect(kept("soft", 2000)).toBe(2 * kept("soft", 1000))
    expect(stepCost("linear4", 10)).toBe(stepCost("linear4", 10000))
  })
  it("controls at both ends", () => {
    const a = render(<BeyondAttentionRecallLab />)
    for (const { name } of KINDS)
      for (const n of NS) {
        fireEvent.click(screen.getByRole("button", { name }))
        fireEvent.click(screen.getByRole("button", { name: String(n) }))
        for (let i = 0; i < 3; i++) {
          fireEvent.click(screen.getByRole("button", { name: "换一题" }))
          expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
        }
      }
    cleanup()
    const b = render(<BeyondAttentionCostLab />)
    const s = screen.getByRole("slider") as HTMLInputElement
    for (const v of [s.min, s.max]) {
      fireEvent.change(s, { target: { value: v } })
      expect(b.container.innerHTML).not.toMatch(/NaN|undefined/)
    }
  })
})
