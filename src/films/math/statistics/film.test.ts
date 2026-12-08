/**
 * The numbers the 抽样与估计 film shows and says, against the lesson's simulation (src/widgets/math/statistics.ts): the
 * film draws every exam, hill and interval from the same functions as the experiments, and these are the moments the
 * narration names.
 */
import { render } from "@testing-library/react"
import { createElement } from "react"
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB2, SAMPLING_LABEL } from "@/widgets/math/IntervalsLab"
import { LAB_TITLE as LAB1, N_LABEL } from "@/widgets/math/SpreadLab"
import { statValue } from "@/widgets/math/StatNumbers"
import { EXAMS, LEAN_EASY_SHARE, POOL, TRUE_P, coverage, examCount, standardError } from "@/widgets/math/statistics"
import { FILM_NUMBERS, HALF_KEY, HALF_P, closingAt, film, hillAt, stackAt } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("抽样与估计 film: what it says is what it shows", () => {
  it("the exam: 74 of 100, 74%; the true accuracy 70%", () => {
    expect(FILM_NUMBERS.exam0.right).toBe(74)
    expect(FILM_NUMBERS.exam0.est).toBe("74%")
    expect(line("hook").caption).toContain("考了 100 道题，答对 74 道")
    expect(line("hook").caption).toContain("就是 74% 吗")
    expect(FILM_NUMBERS.truth).toBe("70%")
    expect(line("again").caption).toContain("真实正确率：70%")
    // 换一批题，分数就会变: the two other exams the grid shows differ from 74
    for (const r of FILM_NUMBERS.otherExams) expect(r).not.toBe(74)
  })

  it("the formula said aloud: √(0.7 × 0.3 ÷ 100) ≈ 0.046, 4.6 points; 74% put in gives 4.4", () => {
    expect(FILM_NUMBERS.formula).toEqual({ p: 0.7, q: 0.3, n: 100, value: "0.046" })
    expect(line("formula").caption).toContain("0.7 × 0.3 ÷ 100")
    expect(line("formula").caption).toContain("4.6 个百分点")
    expect(FILM_NUMBERS.se[100]).toBe("4.6")
    expect(FILM_NUMBERS.se[100]).toBe(statValue("se100"))
    expect(FILM_NUMBERS.exam0.seOwn).toBe("4.4")
    expect(line("once").caption).toContain("这一次的 74% 代进去：约 4.4 个百分点")
    // 0.0439 is 4.4 percentage points: the screen says both, so the unit is never left off
    expect(FILM_NUMBERS.exam0.seRaw).toBe("0.044")
    expect(line("formula").caption).toContain("每道题随机、独立地抽")
    expect(line("pp").caption).toContain("70% 到 74%，差 4 个百分点")
  })

  it("four times the questions, half the error: 400 → 2.3, then 1600; and the hill is at those counts when they are named", () => {
    expect(standardError(TRUE_P, 400) * 2).toBeCloseTo(standardError(TRUE_P, 100), 12)
    expect(FILM_NUMBERS.se[400]).toBe("2.3")
    expect(line("four").caption).toContain("考 400 道")
    expect(line("four").caption).toContain("约 2.3 个百分点")
    expect(line("four").caption).toContain("真实正确率不变")
    expect(line("four").caption).toContain("想再减一半，就要 1600 道")
    expect(standardError(TRUE_P, 1600) * 2).toBeCloseTo(standardError(TRUE_P, 400), 12)
    expect(hillAt(b.more, b)).toEqual({ from: 100, to: 100, k: 0 })
    const at = (t: number) => {
      const h = hillAt(t, b)
      return h.k === 0 ? h.from : null
    }
    expect(at(b.se23)).toBe(400)
    expect(at(b.q1600 + 1.2)).toBe(1600)
    // and back to 100 for the interval of chapter 4
    expect(at(b.ciWord)).toBe(100)
  })

  it("the interval: 74% ± 8.6, from 65.4% to 82.6%", () => {
    expect(FILM_NUMBERS.exam0.half).toBe("8.6")
    expect(FILM_NUMBERS.exam0.lo).toBe("65.4%")
    expect(FILM_NUMBERS.exam0.hi).toBe("82.6%")
    expect(line("ciTerm").caption).toContain("这一次是 74%，加减 8.6 个百分点，从 65.4% 到 82.6%")
    expect(line("ci").caption).toContain("近似画法")
    expect(line("ci").caption).toContain("1.96 个")
    // the bell: about 95% of the hill lies within 2 standard errors, said before the interval is drawn
    expect(line("bell").caption).toContain("中间约 95%")
    expect(b.bell).toBeLessThan(b.ci)
  })

  it("the hundred intervals: 95 cover, 5 miss, as said; the counter shows them at that beat", () => {
    expect(FILM_NUMBERS.covered).toBe(95)
    expect(FILM_NUMBERS.missed).toBe(5)
    expect(line("hundred").caption).toContain("95 个盖住了，5 个没盖住")
    expect(coverage(stackAt(b.hit95, b).rows)).toBe(95)
    expect(stackAt(b.hit95, b).sampling).toBe("random")
  })

  it("leaning easy: half and half in the pool, 65% drawn easy, each question 76%; at 1600 questions none of 100 covers", () => {
    expect(FILM_NUMBERS.pool.easyShare).toBe("50%")
    expect(line("tilt").text).toContain("各占一半")
    expect(FILM_NUMBERS.easy.share).toBe("65%")
    expect(FILM_NUMBERS.easy.p).toBe("76%")
    expect(line("tilt").caption).toContain("简单题答对 90%，难题答对一半")
    expect(line("tilt2").caption).toContain("抽中简单题的机会是 65%")
    expect(line("tilt2").caption).toContain("答对一道题的机会变成 76%")
    expect(LEAN_EASY_SHARE * POOL.easyP + (1 - LEAN_EASY_SHARE) * POOL.hardP).toBeCloseTo(0.76, 12)
    expect(FILM_NUMBERS.easy.covered1600).toBe(0)
    expect(line("worse").caption).toContain("1600 道题，100 个区间一个都没盖住")
    // The counter stays hidden during the morph, then shows the new settled count.
    const mid = stackAt(b.inSim + 0.4, b)
    expect(mid.settled.n).toBe(400)
    expect(coverage(mid.settled.rows)).toBe(FILM_NUMBERS.easy.covered400)
    expect(mid.rows).not.toBe(mid.settled.rows)
    const end = stackAt(b.none, b)
    expect(end.settled.n).toBe(1600)
    expect(end.rows).toBe(end.settled.rows)
    expect(end.n).toBe(1600)
    expect(end.sampling).toBe("easy")
    expect(coverage(end.rows)).toBe(0)
    const { queryByText, rerender } = render(createElement(film.Stage, { t: b.inSim + 0.4, b, still: false }))
    expect(queryByText("本批模拟")).toBeNull()
    rerender(createElement(film.Stage, { t: b.none, b, still: false }))
    expect(queryByText("本批模拟")).not.toBeNull()
    // narrower as the questions grow, while the stack is shown
    expect(FILM_NUMBERS.easy.covered100).toBeGreaterThan(FILM_NUMBERS.easy.covered400)
    expect(FILM_NUMBERS.easy.covered400).toBeGreaterThan(FILM_NUMBERS.easy.covered1600)
  })

  it("names the experiments, their controls and what to watch the way the page does", () => {
    expect(LAB1).toBe("同一个模型，考一千次")
    expect(LAB2).toBe("一百次考试，一百个区间")
    expect(line("todo1").text).toContain(LAB1.split("，")[1])
    expect(line("todo1").text).toContain(LAB1.split("，")[0])
    expect(line("todo1").text).toContain(N_LABEL)
    expect(line("todo3").text).toContain(LAB2)
    expect(line("todo3").text).toContain(SAMPLING_LABEL.easy)
    // the closing card's pictures move the way the narration says
    expect(closingAt(b.narrow + 1.4, b).hill.k).toBeCloseTo(1, 6)
    expect(coverage(closingAt(b.pull + 1.3, b).rows)).toBe(0)
    // dragging the true accuracy to 50% on the small picture: the line goes to 50% and the same exams spread wider
    const end = closingAt(b.toHalf + 1.4, b)
    expect(end.p).toBeCloseTo(0.5, 6)
    expect(end.hill).toMatchObject({ from: 400, to: HALF_KEY })
    expect(closingAt(b.toHalf - 1, b).p).toBeCloseTo(TRUE_P, 6)
    const sd = (p: number) => {
      const xs = Array.from({ length: EXAMS }, (_, i) => examCount(i, 400, p) / 400)
      const m = xs.reduce((a, x) => a + x, 0) / xs.length
      return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length)
    }
    expect(sd(HALF_P)).toBeGreaterThan(sd(TRUE_P))
  })

  it("keeps the prediction's answer off: the film never says what 1000 questions give", () => {
    // the guess before the first experiment asks for the standard error at 1000 questions (1.4 points)
    expect(statValue("se1000")).toBe("1.4")
    expect(all).not.toMatch(/1000 道|一千道|1\.4|一点四|1\.45|根号十|√10/)
  })

  it("the poster is the hundred intervals with their count", () => {
    expect(film.poster).toBeGreaterThan(b.hit95)
    expect(film.poster).toBeLessThan(b.unknown2)
  })
})
