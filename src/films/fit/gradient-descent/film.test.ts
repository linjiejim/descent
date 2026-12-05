/**
 * The numbers the 梯度下降 film shows and says, against the lesson's model (src/widgets/fit/descent.ts): the film draws
 * every path and number from the same data and engine, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { BEST, DEFAULT_LR, DEMO_LR, GOALS, LANDSCAPE, STARTS, stepsToReach } from "@/widgets/fit/descent"
import { gdValue } from "@/widgets/fit/GdNumbers"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const A = STARTS.A
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("梯度下降 film: the numbers on screen are the model's", () => {
  it("0.03 takes 186 steps to bring the loss under 0.1, as the narration says", () => {
    expect(FILM_NUMBERS.slowLr).toBe(DEFAULT_LR)
    expect(stepsToReach(A.w, A.b, 0.03, 0.1, 2000)).toBe(186)
    expect(FILM_NUMBERS.slowSteps).toBe(186)
    expect(GOALS.quick.loss).toBe(0.1)
    expect(line("small").caption).toContain("0.03")
    expect(line("small").caption).toContain("186 步")
    expect(line("small").caption).toContain("0.1 以下")
    // the run the film draws stops exactly there
    const slow = FILM_NUMBERS.runs.slow
    expect(slow.length - 1).toBe(186)
    expect(slow[186].loss).toBeLessThan(0.1)
    expect(slow[185].loss).toBeGreaterThanOrEqual(0.1)
    // 每一步都在下降
    for (let i = 1; i < slow.length; i++) expect(slow[i].loss).toBeLessThan(slow[i - 1].loss)
  })

  it("the valley's two curvatures differ about 20 times", () => {
    expect(Math.round(LANDSCAPE.ratio)).toBe(20)
    expect(FILM_NUMBERS.ratio).toBe(20)
    expect(line("valley").caption).toContain("20 倍")
    // the two curvatures on screen are the lesson's
    expect(FILM_NUMBERS.curvature.sharp).toBe(gdValue("steep"))
    expect(FILM_NUMBERS.curvature.gentle).toBe(gdValue("flat"))
  })

  it("「再大一些」 overshoots the valley floor, bounces, and converges", () => {
    const lr = FILM_NUMBERS.midLr
    expect(lr).toBeGreaterThan(LANDSCAPE.overshoot)
    expect(lr).toBeLessThan(LANDSCAPE.threshold)
    expect(stepsToReach(A.w, A.b, lr, 0.1, 2000)).toBeLessThan(Infinity)
    const mid = FILM_NUMBERS.runs.mid
    // the deviation along the sharp direction flips sign every step (来回跳) and shrinks (一次比一次近)
    const [sw, sb] = LANDSCAPE.steepDir
    const c = mid.map((p) => (p.w - BEST.w) * sw + (p.b - BEST.b) * sb)
    for (let i = 1; i < 10; i++) {
      expect(Math.sign(c[i])).toBe(-Math.sign(c[i - 1]))
      expect(Math.abs(c[i])).toBeLessThan(Math.abs(c[i - 1]))
    }
  })

  it("「再大」 is past the line: every jump is longer than the last, and the loss ends up climbing", () => {
    const lr = FILM_NUMBERS.bigLr
    expect(lr).toBeGreaterThan(LANDSCAPE.threshold)
    // not 10 × the default: that is the prediction's question, which the film must not answer
    expect(lr).not.toBeCloseTo(DEFAULT_LR * 10, 6)
    const big = FILM_NUMBERS.runs.big
    const jumps = big.slice(1).map((p, i) => Math.hypot(p.w - big[i].w, p.b - big[i].b))
    for (let i = 1; i < jumps.length; i++) expect(jumps[i]).toBeGreaterThan(jumps[i - 1])
    expect(big[big.length - 1].loss).toBeGreaterThan(100 * big[0].loss)
    expect(stepsToReach(A.w, A.b, lr, 0.1, 2000)).toBe(Infinity)
  })

  it("the zigzag in chapter 5 is a rate that still converges, close under the line", () => {
    const lr = FILM_NUMBERS.zigLr
    expect(lr).toBeGreaterThan(LANDSCAPE.bestLr)
    expect(lr).toBeLessThan(LANDSCAPE.threshold)
    expect(stepsToReach(A.w, A.b, lr, 0.1, 2000)).toBeLessThan(Infinity)
  })

  it("the gradient at A is the step-through's", () => {
    expect(FILM_NUMBERS.gradA.gw).toBe(gdValue("aGw"))
    expect(FILM_NUMBERS.gradA.gb).toBe(gdValue("aGb"))
  })

  it("a step's length is the rate times the size of the gradient, at the steep start and near the bottom", () => {
    for (const s of [FILM_NUMBERS.bigStep, FILM_NUMBERS.smallStep]) {
      expect(s.lr).toBe(gdValue("demoLr"))
      expect(Number(s.lr) * Number(s.grad)).toBeCloseTo(Number(s.len), 2)
    }
    expect(Number(FILM_NUMBERS.bigStep.len)).toBeGreaterThan(20 * Number(FILM_NUMBERS.smallStep.len))
    expect(Number(FILM_NUMBERS.bigStep.lr)).toBe(DEMO_LR)
  })

  it("the poster is the 3D valley with the arrow turned downhill, before the camera tilts", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.flip + 0.9)
    expect(film.poster).toBeLessThan(b.local + 0.3)
  })
})
