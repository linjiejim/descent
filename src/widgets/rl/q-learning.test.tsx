import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { DEFAULTS, EPISODES, SHORTEST, after, firstShortest, isShortest, MAZE } from "./q-learning-core"
import { QWalkLab, walk } from "./QWalkLab"
import { QTrainLab } from "./QTrainLab"

const share = (s: typeof DEFAULTS) => {
  let ok = 0
  for (let seed = 1; seed <= 300; seed++) if (isShortest(after(s, EPISODES, seed).path)) ok++
  return ok / 300
}

describe("q-learning", () => {
  it("shortest way to the flag is 6 steps", () => expect(SHORTEST).toBe(6))

  it("default exploration goes for the treat; a lot of exploring finds the flag", () => {
    const d = after(DEFAULTS, EPISODES, 1).path
    expect(MAZE.treats).toContain(d.path.at(-1))
    expect(isShortest(after({ ...DEFAULTS, epsilon: 0.9 }, EPISODES, 1).path)).toBe(true)
    expect(firstShortest({ ...DEFAULTS, epsilon: 0.9 }, 1)).toBe(58)
    expect(share(DEFAULTS)).toBeLessThan(0.05)
    expect(share({ ...DEFAULTS, epsilon: 0.9 })).toBe(1)
  }, 60_000)

  it("the discount question: with γ 0.5 the treat wins", () => {
    const p = after({ alpha: 0.5, gamma: 0.5, epsilon: 0.9 }, EPISODES, 1).path
    expect(MAZE.treats).toContain(p.path.at(-1))
    expect(2 * 0.5 ** 2).toBe(0.5)
    expect((10 * 0.5 ** 5).toFixed(2)).toBe("0.31")
  })

  it("the sliders' ends give numbers", () => {
    for (const alpha of [0.05, 1]) for (const gamma of [0.5, 1]) for (const epsilon of [0, 1]) {
      const r = after({ alpha, gamma, epsilon }, EPISODES, 1)
      expect(r.q.flat().every(Number.isFinite)).toBe(true)
    }
  })

  it("the walk remembers walls and ends on a pit", () => {
    const w = walk(walk({ at: 0, steps: 0, total: 0, attempts: 1, known: [0], end: "", best: null }, 1), 2)
    expect(w.known).toContain(5)
    expect(w.at).toBe(1)
    render(
      <TooltipProvider>
        <QWalkLab />
        <QTrainLab />
      </TooltipProvider>,
    )
    for (const n of ["上", "下", "左", "右"]) fireEvent.click(screen.getByRole("button", { name: `往${n}走` }))
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
