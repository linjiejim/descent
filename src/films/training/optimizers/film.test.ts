/**
 * The numbers the 优化器 film shows and says, against the lesson's runs (src/widgets/training/optimizers.ts): the
 * film draws every path and number from the same engine runs as the experiments, and these are the ones the
 * narration names.
 */
import { describe, expect, it, vi } from "vitest"

vi.setConfig({ testTimeout: 60000 })
import { LANDSCAPE, sliderValues } from "@/widgets/fit/descent"
import { fastestFromA } from "@/widgets/fit/GdNumbers"
import { BAR, DECAY, FILM_SETTINGS, acrossAlong, adamDefaultFastest, gdFastest, momentumGoal, stepsToSettle, terminalFactor } from "@/widgets/training/optimizers"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("优化器 film: chapter 1, one learning rate", () => {
  it("「大了，横着来回跳；小了，顺着慢慢挪」: 0.26 overshoots across the valley every step, 0.03 does not", () => {
    expect(FILM_NUMBERS.zig.lr).toBeGreaterThan(LANDSCAPE.overshoot)
    expect(FILM_NUMBERS.zig.lr).toBeLessThan(LANDSCAPE.threshold)
    expect(FILM_NUMBERS.crawl.lr).toBeLessThan(LANDSCAPE.overshoot)
    // across: the deviation from the bottom along the sharp direction flips sign every step at 0.26
    const [sw, sb] = LANDSCAPE.steepDir
    const zig = FILM_NUMBERS.runs.zig.points.slice(0, 12).map((p) => p.gw * sw + p.gb * sb)
    for (let i = 1; i < zig.length; i++) expect(Math.sign(zig[i])).toBe(-Math.sign(zig[i - 1]))
  })

  it("「在滑条上，最快也要 42 步」, the same 42 梯度下降 finds, and no fixed rate does better", () => {
    expect(gdFastest()).toEqual(fastestFromA())
    expect(FILM_NUMBERS.best.steps).toBe(42)
    expect(line("best").caption).toContain("42 步")
    // every value on the slider, and a fine sweep round the best one
    const sweep = [...sliderValues(), ...Array.from({ length: 700 }, (_, i) => 0.2 + i * 1e-4)]
    for (const lr of sweep) expect(stepsToSettle({ method: "gd", lr, beta: 0 })).toBeGreaterThanOrEqual(42)
  })
})

describe("优化器 film: chapter 2, momentum", () => {
  it("「学习率同样是 0.1，梯度下降要 104 步，加上 0.6 的动量，只要 35 步」", () => {
    expect(FILM_SETTINGS.gd01.lr).toBe(0.1)
    expect(FILM_SETTINGS.mom).toEqual({ method: "momentum", lr: 0.1, beta: 0.6 })
    expect(FILM_NUMBERS.gd01).toBe(104)
    expect(FILM_NUMBERS.mom.steps).toBe(35)
    for (const s of ["0.1", "104 步", "0.6 的动量", "35 步"]) expect(line("mom4").caption).toContain(s)
    // 35 also beats gradient descent's best
    expect(FILM_NUMBERS.mom.steps).toBeLessThan(FILM_NUMBERS.best.steps)
  })

  it("「横着时正时负，顺着方向不变，越攒越大」 on the run the close-up draws", () => {
    const run = FILM_NUMBERS.runs.mom
    const parts = run.points.slice(0, 10).map((p) => acrossAlong(p.gw, p.gb))
    // across: both signs within the first ten steps
    expect(parts.some((p) => p.across > 0) && parts.some((p) => p.across < 0)).toBe(true)
    // along: one sign throughout
    expect(parts.every((p) => p.along < 0)).toBe(true)
    // the velocity along the valley grows past the gradient along it (v = −Δp / lr)
    const lr = run.settings.lr
    const v3 = acrossAlong(-(run.points[4].w - run.points[3].w) / lr, -(run.points[4].b - run.points[3].b) / lr)
    expect(Math.abs(v3.along)).toBeGreaterThan(1.8 * Math.abs(parts[3].along))
  })

  it("the film never shows momentum surviving past lr / (1 − β) > the line: that is the prediction's question", () => {
    for (const s of [FILM_SETTINGS.mom, FILM_SETTINGS.wobble]) expect(s.lr * terminalFactor(s.beta)).toBeLessThan(LANDSCAPE.threshold)
  })

  it("「动量系数太大，会冲过谷底，来回晃好几回才停稳」: 0.95 crosses the valley floor again and again", () => {
    const run = FILM_NUMBERS.runs.wobble
    expect(FILM_NUMBERS.wobble.beta).toBe(0.95)
    // the deviation along the gentle direction changes sign several times before it settles
    const [fw, fb] = LANDSCAPE.flatDir
    const along = run.points.map((p) => p.gw * fw + p.gb * fb)
    let flips = 0
    for (let i = 1; i < (run.settled ?? 0); i++) if (Math.sign(along[i]) !== Math.sign(along[i - 1])) flips++
    expect(flips).toBeGreaterThanOrEqual(3)
    // it dips under the target line and comes back out before it stays
    expect(FILM_NUMBERS.wobble.firstBelow).toBeLessThan(FILM_NUMBERS.wobble.steps)
    expect(FILM_NUMBERS.wobble.steps).toBeGreaterThan(3 * FILM_NUMBERS.mom.steps)
  })
})

describe("优化器 film: chapter 3, Adam", () => {
  it("「梯度下降的第一步，一个参数挪 0.59，另一个只挪 0.16；Adam 的第一步，两个都挪 0.1」", () => {
    expect(FILM_NUMBERS.first).toMatchObject({ gdW: "0.589", gdB: "0.158", adamW: "0.100", adamB: "0.100" })
    for (const s of ["0.1", "0.59", "0.16"]) expect(line("adam5").caption).toContain(s)
    expect(FILM_SETTINGS.adam01.lr).toBe(FILM_SETTINGS.gd01.lr)
  })

  it("「这次前三十步，每个参数每一步都没超过学习率」: no step of the run the film draws is longer than the rate (an observation about this run, not the paper's bound)", () => {
    const run = FILM_NUMBERS.runs.adam01
    const lr = run.settings.lr
    for (let i = 1; i < run.points.length; i++) {
      expect(Math.abs(run.points[i].w - run.points[i - 1].w)).toBeLessThanOrEqual(lr * 1.0001)
      expect(Math.abs(run.points[i].b - run.points[i - 1].b)).toBeLessThanOrEqual(lr * 1.0001)
    }
  })

  it("「两个平均用论文推荐的值，在滑条上选学习率，最快也要 67 步」, over the whole slider", () => {
    expect(adamDefaultFastest().steps).toBe(67)
    expect(FILM_NUMBERS.adamFast.steps).toBe(67)
    expect(line("adam7").caption).toContain("67 步")
    for (const lr of sliderValues()) expect(stepsToSettle({ method: "adam", lr, beta: 0.9 })).toBeGreaterThanOrEqual(67)
    expect(67).toBeGreaterThan(FILM_NUMBERS.best.steps)
  })
})

describe("优化器 film: chapter 4, weight decay", () => {
  it("「构造的梯度大小是 10，从 1 出发，2000 步后，加进梯度的那种只缩到 0.80，AdamW 缩到 0.13」", () => {
    expect(FILM_NUMBERS.decay.sigma).toBe(10)
    expect(DECAY.w0).toBe(1)
    expect(DECAY.steps).toBe(2000)
    expect(FILM_NUMBERS.decay.l2.toFixed(2)).toBe("0.80")
    expect(FILM_NUMBERS.decay.decoupled.toFixed(2)).toBe("0.13")
    for (const s of ["大小是 10", "从 1 出发", "2000 步", "0.80", "0.13"]) expect(line("wdnum").caption).toContain(s)
  })
})

describe("优化器 film: the closing card and the poster", () => {
  it("the first goal is the experiment's", () => {
    expect(momentumGoal()).toBe(21)
    expect(BAR).toBe(0.0604)
  })

  it("the poster is chapter 2's two curves, after 35 steps is said", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.s35)
    expect(film.poster).toBeLessThan(b.mom5)
  })
})
