/** ship/alignment: the toy's numbers and the lab. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { AlignmentLab } from "./AlignmentLab"
import { PICKS, WEIGHTS, bestPick, curve, pickBest } from "./alignment-core"

describe("alignment toy", () => {
  it("the score keeps rising while the true value peaks and falls", () => {
    const c = curve(0.5)
    c.slice(1).forEach((p, i) => expect(p.score).toBeGreaterThan(c[i].score))
    // At w = penalty = 0.5, usefulness is the midpoint of score and value.
    const useful = (n: number) => {
      const { score, value } = pickBest(0.5, n)
      return (score + value) / 2
    }
    expect(useful(4096)).toBeGreaterThan(useful(16))
    expect(pickBest(0.5, 4096).value).toBeCloseTo(-1.4452, 4)
    expect(pickBest(0.5, 19).value).toBeGreaterThan(bestPick(0.5).value)
    expect(bestPick(0.5).n).toBe(16)
    expect(pickBest(0.5, 4096).value).toBeLessThan(pickBest(0.5, 1).value)
  })
  it("a right score does not come apart", () => {
    const c = curve(0)
    c.slice(1).forEach((p, i) => expect(p.value).toBeGreaterThan(c[i].value))
  })
  it("stays finite everywhere", () => {
    for (const { w } of WEIGHTS) for (const n of PICKS) for (const v of Object.values(pickBest(w, n))) expect(Number.isFinite(v)).toBe(true)
  })
  it("lab plays", () => {
    render(<TooltipProvider><AlignmentLab /></TooltipProvider>)
    fireEvent.change(screen.getByRole("slider", { name: "挑选范围" }), { target: { value: String(PICKS.length - 1) } })
    expect(document.body.textContent).toContain("不如随手拿一个")
    cleanup()
  })
})
