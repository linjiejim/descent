import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { RANGE, expectedScore, noise, reinforce, throwShot } from "@/engine/rl-pg.ts"
import { LR, SHOTS, START, below, finals, mean } from "./policy-gradient-core"
import { PgThrowLab, path } from "./PgThrowLab"
import { PgBaselineLab } from "./PgBaselineLab"

describe("policy-gradient", () => {
  it("the numbers the page quotes: 200 seeds, 100 shots", () => {
    const a = finals(100, true)
    const b = finals(100, false)
    expect([mean(a).toFixed(2), mean(b).toFixed(2)]).toEqual(["0.94", "0.76"])
    expect([below(a, 0.5), below(b, 0.5)]).toEqual([0, 20])
  }, 60_000)

  it("without a baseline a poor shot still pulls the knobs towards it", () => {
    const s = throwShot(START, [-2, -2])
    expect(s.reward).toBeGreaterThan(0)
    const run = reinforce(START, 1, 1, LR, false)
    const first = run.shots[0]
    expect(Math.sign(run.final.angle - START.angle)).toBe(Math.sign(first.shot.angle - START.angle))
  })

  it("the reader and the algorithm meet the same noise", () => {
    const z = noise(4, SHOTS)
    expect(reinforce(START, 4, SHOTS, LR, true).shots[0]).toEqual(throwShot(START, z[0]))
    for (const angle of RANGE.angle) for (const speed of RANGE.speed) {
      expect(Number.isFinite(expectedScore({ angle, speed }))).toBe(true)
      expect(path({ angle, speed })).not.toMatch(/NaN/)
    }
  })

  it("throwing and finishing shows the algorithm's total", () => {
    render(
      <TooltipProvider>
        <PgThrowLab />
        <PgBaselineLab />
      </TooltipProvider>,
    )
    for (let i = 0; i < SHOTS; i++) fireEvent.click(screen.getByRole("button", { name: "投一球" }))
    expect(document.body.textContent).toContain("算法停在")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
