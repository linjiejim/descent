/**
 * math/statistics: the numbers the lesson text, the two experiments and the film quote, against the simulation that
 * computes them (statistics.ts), the sampler against the binomial it claims to draw from, and the experiments pushed
 * to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { AGAIN_LABEL, IntervalsLab, LAB_TITLE as LAB2, SAMPLING_LABEL, note as intervalNote, summary } from "./IntervalsLab"
import { LAB_TITLE as LAB1, NEXT_LABEL, SpreadLab, note as spreadNote } from "./SpreadLab"
import { fpc, normalCdf, statValue } from "./StatNumbers"
import { pct, pct1, pts, pts2 } from "./stat-format"
import {
  BATCHES,
  DEFAULT_N,
  EXAMS,
  INTERVAL_N_STEPS,
  LEAN_EASY_SHARE,
  N_STEPS,
  POOL,
  P_RANGE,
  TRUE_P,
  Z95,
  batch,
  countCdf,
  countPmf,
  coverage,
  exactCoverage,
  exactWithin,
  exam,
  examCount,
  examMarks,
  histogram,
  intervalOf,
  rightChance,
  spread,
  standardError,
} from "./statistics"

afterEach(cleanup)

/** n choose k, exactly enough for small n. */
const choose = (n: number, k: number) => {
  let c = 1
  for (let j = 0; j < k; j++) c = (c * (n - j)) / (j + 1)
  return c
}

describe("the pool and the sampler", () => {
  it("the pool is 70% overall; leaning easy makes each question 76%", () => {
    expect(POOL.easyShare * POOL.easyP + (1 - POOL.easyShare) * POOL.hardP).toBeCloseTo(TRUE_P, 12)
    expect(rightChance("random")).toBeCloseTo(0.7, 12)
    expect(LEAN_EASY_SHARE).toBe(0.65)
    expect(rightChance("easy")).toBeCloseTo(0.76, 12)
    expect(statValue("easyP")).toBe("76%")
  })

  it("the count's distribution is the binomial: against n choose k, summing to 1, without underflow at n = 1600", () => {
    for (const k of [0, 3, 7, 10]) expect(countPmf(10, 0.7, k)).toBeCloseTo(choose(10, k) * 0.7 ** k * 0.3 ** (10 - k), 12)
    for (const n of N_STEPS)
      for (const p of [P_RANGE.min, 0.5, TRUE_P, P_RANGE.max]) {
        const c = countCdf(n, p)
        expect(c[n]).toBeCloseTo(1, 12)
        for (let k = 1; k <= n; k++) expect(c[k]).toBeGreaterThanOrEqual(c[k - 1])
        expect(c.every(Number.isFinite)).toBe(true)
      }
  })

  it("draws every exam inside 0…n, the same every time, and moves each exam monotonically with the true accuracy", () => {
    for (const n of N_STEPS)
      for (let i = 0; i < EXAMS; i += 37) {
        const k = examCount(i, n, TRUE_P)
        expect(k).toBeGreaterThanOrEqual(0)
        expect(k).toBeLessThanOrEqual(n)
        expect(examCount(i, n, TRUE_P)).toBe(k)
        expect(examCount(i, n, 0.76)).toBeGreaterThanOrEqual(k)
      }
  })

  it("a thousand exams spread the way the formula says: measured within 1% of √(p(1 − p)/n) at every slider stop, p = 70%", () => {
    for (const n of N_STEPS) {
      const s = spread(n, TRUE_P)
      expect(s.se).toBeCloseTo(Math.sqrt((0.7 * 0.3) / n), 12)
      expect(Math.abs(s.sd / s.se - 1), `n = ${n}`).toBeLessThan(0.01)
      expect(Math.abs(s.mean - TRUE_P), `n = ${n}`).toBeLessThan(0.01)
    }
  })

  it("about 95% of the thousand land within 1.96 standard errors (exactly, by the binomial: 92–96%, the counts are whole numbers)", () => {
    for (const n of N_STEPS) {
      const ex = exactWithin(n, TRUE_P)
      expect(ex).toBeGreaterThan(0.92)
      expect(ex).toBeLessThan(0.96)
      expect(Math.abs(spread(n, TRUE_P).within / EXAMS - ex)).toBeLessThan(0.02)
    }
  })

  it("the histogram holds every exam, in bins of whole percents from 100 questions up", () => {
    for (const n of N_STEPS) {
      const s = spread(n, TRUE_P)
      const h = histogram(s.counts, n)
      expect(h.bins.reduce((a, b) => a + b.count, 0)).toBe(EXAMS)
      expect(h.width).toBeCloseTo(1 / Math.min(n, 100), 12)
    }
  })

  it("the film's picture of exam 0: 100 questions, 74 of them right", () => {
    const marks = examMarks(0, DEFAULT_N)
    expect(marks).toHaveLength(100)
    expect(marks.filter(Boolean)).toHaveLength(examCount(0, DEFAULT_N, TRUE_P))
  })
})

describe("the numbers the text and the film say", () => {
  it("exam 0: 74 of 100, so 74%; its own standard error 4.39, its 95% interval 65.4% to 82.6% (± 8.6)", () => {
    const e = exam(0, DEFAULT_N)
    expect(e.right).toBe(74)
    expect(statValue("exam0Right")).toBe("74")
    expect(statValue("exam0Est")).toBe("74%")
    expect(statValue("seFrom0x")).toBe("4.39")
    expect(pts(e.se)).toBe("4.4")
    expect(statValue("ci0Half")).toBe("8.6")
    expect(statValue("ci0Lo")).toBe("65.4%")
    expect(statValue("ci0Hi")).toBe("82.6%")
    expect(e.covers).toBe(true)
  })

  it("standard errors at 70%: 4.6 at 100 questions, 2.3 at 400 (exactly half), 1.1 at 1600, 1.4 at 1000", () => {
    expect(statValue("trueP")).toBe("70%")
    expect(statValue("se100")).toBe("4.6")
    expect(statValue("se100x")).toBe("4.58")
    expect(standardError(TRUE_P, 400)).toBeCloseTo(standardError(TRUE_P, 100) / 2, 12)
    expect(standardError(TRUE_P, 1600)).toBeCloseTo(standardError(TRUE_P, 400) / 2, 12)
    expect(statValue("se400")).toBe("2.3")
    expect(statValue("se1600")).toBe("1.1")
    expect(statValue("se1000")).toBe("1.4")
    expect(statValue("se1000x")).toBe("1.45")
    // the prediction's wrong answers: ten times smaller, and half
    expect(statValue("se1000linear")).toBe("0.5")
    expect(statValue("sqrt10")).toBe("3.16")
    // the sliders reach every number the text names
    for (const n of [25, 100, 400, 1000, 1600]) expect(N_STEPS).toContain(n)
  })

  it("the formula said aloud: √(0.7 × 0.3 ÷ 100) ≈ 0.046", () => {
    expect(Math.sqrt((0.7 * 0.3) / 100).toFixed(3)).toBe("0.046")
    expect(statValue("se400work")).toBe("√(0.7 × 0.3 ÷ 400) ≈ 2.29")
  })

  it("the first hundred exams at 100 questions: 95 intervals cover 70%, 5 miss", () => {
    const rows = batch(0, DEFAULT_N, "random")
    expect(coverage(rows)).toBe(95)
    expect(rows.filter((r) => !r.covers)).toHaveLength(5)
    expect(rows[0]).toEqual(exam(0, DEFAULT_N))
  })

  it("at random, every batch at every slider stop covers 90-something of 100 (「一直是 90 多个」)", () => {
    for (const n of INTERVAL_N_STEPS)
      for (let b = 0; b < BATCHES; b++) {
        const c = coverage(batch(b, n, "random"))
        expect(c, `n = ${n}, batch ${b}`).toBeGreaterThanOrEqual(90)
        expect(c, `n = ${n}, batch ${b}`).toBeLessThan(100)
      }
  })

  it("leaning easy, the first batch covers 85 at 25 questions, 73 at 100, 0 at 1600; the estimates average about 76%", () => {
    expect(coverage(batch(0, 25, "easy"))).toBe(85)
    expect(coverage(batch(0, 100, "easy"))).toBe(73)
    expect(coverage(batch(0, 1600, "easy"))).toBe(0)
    expect(statValue("easyCov25")).toBe("85")
    expect(statValue("easyCov100")).toBe("73")
    expect(statValue("easyCov1600")).toBe("0")
    // fewer as the exams grow, at every step
    let last = 101
    for (const n of INTERVAL_N_STEPS) {
      const c = coverage(batch(0, n, "easy"))
      expect(c).toBeLessThanOrEqual(last)
      last = c
    }
    expect(Math.abs(summary(0, 1600, "easy").mean - 0.76)).toBeLessThan(0.005)
    // 16 times the questions: the intervals shrink to about a quarter
    const ratio = summary(0, 1600, "easy").half / summary(0, 100, "easy").half
    expect(ratio).toBeGreaterThan(0.22)
    expect(ratio).toBeLessThan(0.28)
  })

  it("the long-run coverage, exactly: 95.0% at 100 questions, 93.5% at 50; leaning easy, almost none at 1600", () => {
    expect(statValue("exactCov100")).toBe("95.0%")
    expect(statValue("exactCov50")).toBe("93.5%")
    expect(exactCoverage(1600, "easy")).toBeLessThan(0.001)
  })

  it("ten right out of ten: the standard error worked out from it is 0, the interval a point", () => {
    const all = intervalOf(0, 10, 10)
    expect(all.se).toBe(0)
    expect(all.lo).toBe(1)
    expect(all.hi).toBe(1)
  })

  it("the quiz on a second exam: 288 of 400 (72%), interval 67.6% to 76.4%; a new score lands in an old interval 83% of the time on average", () => {
    expect(statValue("q400Right")).toBe("288")
    expect(statValue("q400Est")).toBe("72%")
    expect(statValue("q400Lo")).toBe("67.6%")
    expect(statValue("q400Hi")).toBe("76.4%")
    expect(normalCdf(Z95)).toBeCloseTo(0.975, 4)
    expect(statValue("newInOld")).toBe("83%")
  })

  it("the quiz on pool size: the correction for 400 of 10,000 is 0.98, 2.29 becomes 2.25 points", () => {
    expect(statValue("fpc")).toBe("0.98")
    expect(statValue("se400x")).toBe("2.29")
    expect(statValue("se400fpc")).toBe("2.25")
    expect(fpc(1_000_000, 400)).toBeGreaterThan(0.9997)
    expect(standardError(TRUE_P, 400) * (1 - fpc(10000, 400))).toBeLessThan(0.001)
  })

  it("formats percents and points one way", () => {
    expect(pct(0.74)).toBe("74%")
    expect(pct(0.70625)).toBe("70.6%")
    expect(pct1(0.654)).toBe("65.4%")
    expect(pts(0.0458)).toBe("4.6")
    expect(pts2(0.04583)).toBe("4.58")
  })
})

describe("the notes read the state right", () => {
  it("the first experiment's note at every stop and every true accuracy", () => {
    expect(spreadNote(100, TRUE_P)).toContain("题数变成 4 倍（400 道），它只减到一半，2.3")
    expect(spreadNote(1600, TRUE_P)).toContain("从 400 道到 1600 道")
    for (const n of N_STEPS)
      for (let p = P_RANGE.min; p <= P_RANGE.max + 1e-9; p += P_RANGE.step) expect(spreadNote(n, Math.round(p * 100) / 100)).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("the second experiment's note: neutral at random, a warning then bad leaning easy", () => {
    expect(intervalNote(100, "random", summary(0, 100, "random")).text).toContain("100 个里 95 个盖住了真实正确率 70%")
    expect(intervalNote(25, "easy", summary(0, 25, "easy")).tone).toBe("warn")
    const bad = intervalNote(1600, "easy", summary(0, 1600, "easy"))
    expect(bad.tone).toBe("bad")
    expect(bad.text).toContain("100 个里 0 个")
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it(`${LAB1}: both sliders to both ends, and the next exam`, () => {
    const { container } = render(<SpreadLab />)
    expect(container.textContent).toContain(LAB1)
    expect(container.textContent).toContain("74 / 100（74%）")
    expect(container.textContent).toContain("4.6 个百分点")
    for (const s of sliders())
      for (const v of [s.min, s.max]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    fireEvent.click(screen.getByRole("button", { name: NEXT_LABEL }))
    expect(container.textContent).toContain("第 2 次考试")
  })

  it(`${LAB2}: the slider to both ends, both ways of drawing, every batch`, () => {
    const { container } = render(<IntervalsLab />)
    expect(container.textContent).toContain(LAB2)
    expect(container.textContent).toContain("95 / 100")
    for (const label of [SAMPLING_LABEL.easy, SAMPLING_LABEL.random]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const s of sliders())
        for (const v of [s.min, s.max]) {
          push(s, v)
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
    for (let b = 0; b < BATCHES; b++) fireEvent.click(screen.getByRole("button", { name: AGAIN_LABEL }))
    expect(container.textContent).toContain("第 1 批")
  })
})

describe("what the experiments and the text say about the edges of the ±1.96 rule", () => {
  it("a 200-question exam at 4% right (8 expected wrong-way answers, past the textbook's bar of 5) still covers well under 95% of the time", () => {
    expect(statValue("waldLow")).toBe("89.8%")
  })

  it("the second experiment counts the exams too lopsided for the rule, and says so in its note", () => {
    expect(summary(0, 25, "random").thin).toBe(21)
    expect(summary(0, 25, "easy").thin).toBe(42)
    expect(intervalNote(25, "random", summary(0, 25, "random")).text).toContain("其中 21 次考试答对或答错的题不到 6 道")
    expect(intervalNote(100, "random", summary(0, 100, "random"), 0).text).toContain("挑来演示")
    expect(intervalNote(100, "random", summary(1, 100, "random"), 1).text).not.toContain("挑来演示")
  })

  it("the first experiment's one-exam standard error says what a 0 means when the exam is all right or all wrong", () => {
    const { container } = render(<SpreadLab />)
    const slider = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="range"]'))[1]
    fireEvent.change(slider, { target: { value: String(P_RANGE.max) } })
    const first = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="range"]'))[0]
    fireEvent.change(first, { target: { value: "0" } })
    // 10 questions at 95%: exam 0 is all right
    expect(container.textContent).toContain("10 / 10")
    expect(container.textContent).toContain("全对或全错时不能当真")
  })
})

