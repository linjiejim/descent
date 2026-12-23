/** frontier/continual-learning: what the page says happens, on both seeds, and the controls at their ends. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { ContinualLearningLab } from "./ContinualLearningLab"
import { KEPT, OLD_SHARES, run, sets } from "./continual-learning-core"

afterEach(cleanup)

describe("continual-learning", () => {
  it("B alone costs A a lot; five old points at half the batch recover part, not all", () => {
    for (const seed of [1, 2]) {
      const none = run({ seed, old: 0, kept: 5 })
      const five = run({ seed, old: 16, kept: 5 })
      const many = run({ seed, old: 16, kept: 200 })
      expect(none.afterA.a).toBeGreaterThan(0.9)
      expect(none.afterB.a).toBeLessThan(none.afterA.a - 0.2)
      expect(five.afterB.a).toBeGreaterThan(none.afterB.a + 0.1)
      expect(five.afterB.a).toBeLessThan(five.afterA.a - 0.1)
      expect(many.afterB.a).toBeGreaterThan(many.afterA.a - 0.03)
    }
  })
  it("test points are never training points", () => {
    for (const seed of [1, 2]) {
      const s = sets(seed)
      const seen = new Set([...s.trainA, ...s.trainB].map((p) => `${p.x},${p.y}`))
      expect([...s.testA, ...s.testB].filter((p) => seen.has(`${p.x},${p.y}`))).toHaveLength(0)
    }
  })
  it("controls at both ends", () => {
    const a = render(<ContinualLearningLab />)
    for (const name of ["学完甲", "接着学完乙", String(OLD_SHARES[0]), String(OLD_SHARES[3]), String(KEPT[0]), String(KEPT[2])]) {
      for (const b of screen.getAllByRole("button", { name })) fireEvent.click(b)
      expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
    }
    fireEvent.click(screen.getByRole("button", { name: /换一次训练/ }))
    expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
  })
})
