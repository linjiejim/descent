/** The numbers evals/noise quotes, and its two experiments at both ends of their controls. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { NoiseBarsLab, barsOf, barsNote } from "./NoiseBarsLab"
import { NoiseDuelLab, SKIP_LABEL } from "./NoiseDuelLab"
import { DISC_INDEPENDENT, DISC_STEPS, N_STEPS, P_STRONG, P_WEAK, boxes, questionsFor, round, ruleRight, varPaired, varUnpaired } from "./noise"
import { NOISE_VALUES } from "./noise-numbers"

afterEach(cleanup)

describe("noise numbers", () => {
  it("the boxes keep the two accuracies at every disagreement rate", () => {
    for (const d of DISC_STEPS) {
      const b = boxes(d)
      expect(b.both + b.onlyStrong).toBeCloseTo(P_STRONG, 12)
      expect(b.both + b.onlyWeak).toBeCloseTo(P_WEAK, 12)
      expect(b.onlyStrong + b.onlyWeak).toBeCloseTo(d, 12)
      expect(Math.min(...Object.values(b))).toBeGreaterThanOrEqual(0)
    }
    expect(varPaired(DISC_INDEPENDENT)).toBeCloseTo(varUnpaired, 12)
  })
  it("the quoted values", () => {
    expect(NOISE_VALUES).toMatchObject({ rule100: "65%", rule1000: "88%", rule2000: "95%", needPaired: "2686", needUnpaired: "15978", quizDiff: "1.2", quizLo: "−1.7", quizHi: "+4.1", top10: "77%" })
    expect(questionsFor(varPaired())).toBe(2686)
  })
  it("the exact rule agrees with a simulation", () => {
    let right = 0
    const N = 4000
    for (let i = 0; i < N; i++) {
      const r = round(100 + Math.floor(i / 20), i % 20)
      right += r.rule === null ? 0.5 : r.rule === r.strongAt ? 1 : 0
    }
    expect(Math.abs(right / N - ruleRight(100))).toBeLessThan(0.025)
  })
})

describe("noise experiments", () => {
  it("the game: skipping to the answer finishes twenty rounds", () => {
    const { container } = render(createElement(NoiseDuelLab))
    fireEvent.click(screen.getByText(SKIP_LABEL))
    expect(container.textContent).toContain("其中 20 局是自动按分高填的")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
  it("the bars at both ends", () => {
    render(createElement(NoiseBarsLab))
    for (const n of [N_STEPS[0], N_STEPS.at(-1)!])
      for (const d of [DISC_STEPS[0], DISC_STEPS.at(-1)!]) {
        const { d: diff } = barsOf(0, n, d)
        expect(Number.isFinite(diff.sePaired) && Number.isFinite(diff.seUnpaired)).toBe(true)
        expect(barsNote(n, diff)).not.toMatch(/NaN/)
      }
  })
})
