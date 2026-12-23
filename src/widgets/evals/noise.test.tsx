/** The numbers evals/noise quotes, and its two experiments at both ends of their controls. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { NoiseBarsLab, barsOf, barsNote } from "./NoiseBarsLab"
import { NoiseDuelLab, SKIP_LABEL } from "./NoiseDuelLab"
import { DISC_INDEPENDENT, DISC_STEPS, N_STEPS, P_STRONG, P_WEAK, Z95, boxes, guessAtLeast, questionsFor, round, ruleRight, smallSampleCoverage, varPaired, varUnpaired } from "./noise"
import { pct0, pts1 } from "./noise-format"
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
  it("the bet depends on how often the two disagree", () => {
    expect(NOISE_VALUES).toMatchObject({ disc: "7%", onlyStrong: "4%", onlyWeak: "3%" })
    expect(ruleRight(100)).toBeCloseTo(0.645235, 6)
    expect(ruleRight(100, 0.03)).toBeCloseTo(0.711955, 6)
  })
  it("equal population variances need not yield equal sample bars", () => {
    const { d } = barsOf(0, 100, DISC_INDEPENDENT)
    expect([questionsFor(varPaired(DISC_INDEPENDENT)), questionsFor(varUnpaired)]).toEqual([15978, 15978])
    expect([pts1(Z95 * d.sePaired), pts1(Z95 * d.seUnpaired)]).toEqual(["11.8", "12.4"])
  })
  it("sparse paired intervals can miss the nominal coverage", () => {
    expect(smallSampleCoverage(100, 0.03)).toBeCloseTo(0.860117, 6)
    expect(smallSampleCoverage(100, 0.07)).toBeCloseTo(0.942975, 6)
  })
  it("auto picks break ties both ways and rare scores stay possible", () => {
    const games = Array.from({ length: 200 }, (_, i) => round(Math.floor(i / 20), i % 20))
    expect(new Set(games.filter((x) => x.rule === null).map((x) => x.autoPick))).toEqual(new Set([0, 1]))
    expect(games.every((x) => x.rule === null || x.autoPick === x.rule)).toBe(true)
    expect(pct0(guessAtLeast(17))).toBe("小于 1%")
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
  it("shows coverage for the selected disagreement rate", () => {
    const { container } = render(createElement(NoiseBarsLab))
    expect(container.textContent).toContain("94% 能盖住真实分差")
    fireEvent.change(container.querySelectorAll("input")[1], { target: { value: "0" } })
    expect(container.textContent).toContain("86% 能盖住真实分差")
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
