import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { RANGE, expectedScore, noise, reinforce, reinforceStep, throwShot } from "@/engine/rl-pg.ts"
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
    // the first shot only sets the baseline, in both versions
    expect(reinforce(START, 1, 1, LR, false).final).toEqual(START)
    expect(reinforce(START, 1, 1, LR, true).final).toEqual(START)
    const poor = noise(1, 60).map((z) => throwShot(START, z)).reduce((a, b) => (b.reward < a.reward ? b : a))
    expect(poor.reward).toBeLessThan(0.1)
    const towards = Math.sign(poor.shot.angle - START.angle)
    expect(Math.sign(reinforceStep(START, poor, 0, LR).angle - START.angle)).toBe(towards)
    expect(Math.sign(reinforceStep(START, poor, 0.5, LR).angle - START.angle)).toBe(-towards)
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

  it("the expected score is an integral good to the two places the page shows", () => {
    const fine = (m: { angle: number; speed: number }) => {
      let [sum, total] = [0, 0]
      for (let a = -6; a <= 6; a += 0.1) for (let b = -6; b <= 6; b += 0.1) {
        const w = Math.exp(-(a * a + b * b) / 2)
        total += w
        sum += w * throwShot(m, [a, b]).reward
      }
      return sum / total
    }
    for (const m of [{ angle: 52, speed: 7 }, { angle: 35, speed: 7.85 }]) expect(expectedScore(m)).toBeCloseTo(fine(m), 3)
  })
})
