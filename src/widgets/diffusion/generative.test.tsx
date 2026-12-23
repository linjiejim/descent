import { describe, expect, it } from "vitest"
import { fireEvent, render, screen, cleanup } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { GenerativeGuessLab } from "./GenerativeGuessLab"
import { CELLS, cellOf, ROUNDS, fromMarks, roundData, roundNumbers, surprise, caught, memorised } from "./generative-core"
import { TEXT_NUMBERS } from "./GenerativeNum"

describe("生成是什么", () => {
  it("numbers the lesson quotes (first round)", () => {
    expect(TEXT_NUMBERS).toEqual({ memoCells: "20", memoCaught: "146", memo: "5.97", truth: "5.09", blank: "6.75" })
  })

  it("in every round the truth scores below memorising, and memorising below knowing nothing", () => {
    for (const { value } of ROUNDS) {
      const n = roundNumbers(value)
      expect(n.truth).toBeLessThan(n.memo)
      expect(n.memo).toBeLessThan(n.blank)
      expect(caught(memorised(value), roundData(value).fresh)).toBe(n.memoCaught)
    }
  })

  it("even the best marks for each fixed batch score above the reference", () => {
    for (const { value } of ROUNDS) {
      const { fresh } = roundData(value)
      const counts = Array<number>(CELLS).fill(0)
      for (const p of fresh) counts[cellOf(p)]++
      // For a fixed number of marks, maximise hits by taking the busiest cells first.
      const order = counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a])
      const marks = new Set<number>()
      const best = Math.min(...order.map((i) => surprise(fromMarks(marks.add(i)), fresh)))
      expect(best).toBeGreaterThan(roundNumbers(value).truth)
      expect(best).toBeCloseTo({ moons: 5.230, ring: 5.076, blobs: 4.508 }[value], 3)
    }
  })

  it("marks become a probability that sums to 1", () => {
    for (const m of [new Set<number>(), new Set([3]), new Set(Array.from({ length: CELLS }, (_, i) => i))]) {
      const p = fromMarks(m)
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
      expect(Number.isFinite(surprise(p, roundData("ring").fresh))).toBe(true)
    }
  })

  it("plays a round without NaN", () => {
    const { container } = render(
      <TooltipProvider>
        <GenerativeGuessLab />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: "第 1 行第 1 格" }))
    fireEvent.click(screen.getByRole("button", { name: "交卷" }))
    expect(container.textContent).toContain("你涂的")
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    fireEvent.click(screen.getByRole("button", { name: "换一题" }))
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(container.textContent).not.toContain("你涂的")
    cleanup()
  })
})
