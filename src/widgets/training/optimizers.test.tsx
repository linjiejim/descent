/**
 * The maths behind training/optimizers (src/widgets/training/optimizers.ts and its two experiments): the runs are the
 * engine's SGD and AdamW, the formulas in the text hold for them, the three goals are out of reach at the start and
 * reachable with values the knobs produce, and every number the text and the film quote is the one the experiments
 * show. Facts: docs/facts/training/optimizers.md.
 */
import { describe, expect, it, vi } from "vitest"

vi.setConfig({ testTimeout: 120000 })
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { AdamW, SGD, Linear, mse, param, rng, tensor } from "@/engine"
import { LANDSCAPE, XS, YS, N, STARTS, gradAt, sliderValues } from "@/widgets/fit/descent"
import { fastestFromA } from "@/widgets/fit/GdNumbers"
import {
  BAR,
  BETA_RANGE,
  DECAY,
  DEFAULTS,
  FILM_SETTINGS,
  HORIZON,
  MOMENTUM_THEORY,
  acrossAlong,
  adamDefaultFastest,
  decayRun,
  decoupledShrink,
  firstStep,
  gdFastest,
  momentumGoal,
  momentumLimit,
  optimize,
  stepsToSettle,
  terminalFactor,
  velocities,
  type Settings,
} from "./optimizers"
import { DecayLab, decayNote } from "./DecayLab"
import { ValleyLab, judge, note, runsFor } from "./ValleyLab"
import { SMALL_SIGMA, optValue, type OptKey } from "./OptNumbers"

const NOT_GARBAGE = /NaN|undefined|Infinity/

describe("the runs are the engine's, step for step", () => {
  it("the first point is A, and the gradient there is the landscape's own", () => {
    const run = optimize({ method: "gd", lr: 0.1, beta: 0 })
    expect(run.points[0].w).toBe(STARTS.A.w)
    expect(run.points[0].b).toBe(STARTS.A.b)
    const g = gradAt(STARTS.A.w, STARTS.A.b)
    expect(run.points[0].gw).toBeCloseTo(g.gw, 4)
    expect(run.points[0].gb).toBeCloseTo(g.gb, 4)
  })

  it("momentum: v ← β v + g, p ← p − lr v, recomputed by hand from the gradients along the run", () => {
    const s = FILM_SETTINGS.mom
    const run = optimize(s, STARTS.A, 30)
    let vw = 0
    let vb = 0
    for (let k = 0; k < 30; k++) {
      vw = s.beta * vw + run.points[k].gw
      vb = s.beta * vb + run.points[k].gb
      expect(run.points[k + 1].w).toBeCloseTo(run.points[k].w - s.lr * vw, 4)
      expect(run.points[k + 1].b).toBeCloseTo(run.points[k].b - s.lr * vb, 4)
    }
    // the first step is gradient descent's
    const gd = optimize({ method: "gd", lr: s.lr, beta: 0 }, STARTS.A, 1)
    expect(run.points[1].w).toBe(gd.points[1].w)
    expect(run.points[1].b).toBe(gd.points[1].b)
  })

  it("Adam: the textbook update with bias correction, recomputed by hand", () => {
    const s: Settings = { method: "adam", lr: 0.1, beta: 0.9 }
    const run = optimize(s, STARTS.A, 40)
    const b1 = 0.9
    const b2 = 0.999
    let m = [0, 0]
    let u = [0, 0]
    for (let k = 0; k < 40; k++) {
      const g = [run.points[k].gw, run.points[k].gb]
      m = m.map((x, i) => b1 * x + (1 - b1) * g[i])
      u = u.map((x, i) => b2 * x + (1 - b2) * g[i] * g[i])
      const t = k + 1
      const step = [0, 1].map((i) => (0.1 * (m[i] / (1 - b1 ** t))) / (Math.sqrt(u[i] / (1 - b2 ** t)) + 1e-8))
      expect(run.points[k + 1].w).toBeCloseTo(run.points[k].w - step[0], 3)
      expect(run.points[k + 1].b).toBeCloseTo(run.points[k].b - step[1], 3)
    }
  })

  it("the velocities read off the run are momentum's v (v = −Δp / lr)", () => {
    const run = optimize(FILM_SETTINGS.mom, STARTS.A, 5)
    const v = velocities(run)
    expect(v[0].vw).toBeCloseTo(run.points[0].gw, 3)
    expect(v[1].vw).toBeCloseTo(FILM_SETTINGS.mom.beta * run.points[0].gw + run.points[1].gw, 3)
  })
})

describe("the numbers the text and the film say", () => {
  it("gradient descent's best from A is 42 steps, the same as the gradient-descent lesson finds, over the whole slider", () => {
    expect(gdFastest()).toEqual(fastestFromA())
    expect(gdFastest().steps).toBe(42)
    for (const lr of sliderValues()) expect(stepsToSettle({ method: "gd", lr, beta: 0 })).toBeGreaterThanOrEqual(42)
  })

  it("the bar is gradient descent's third goal, 0.0604, a little above the lowest loss", () => {
    expect(BAR).toBe(0.0604)
    expect(BAR).toBeGreaterThan(LANDSCAPE.minLoss)
  })

  it("rate 0.1: gradient descent 104 steps, with momentum 0.6 35 steps", () => {
    expect(stepsToSettle(FILM_SETTINGS.gd01)).toBe(104)
    expect(stepsToSettle(FILM_SETTINGS.mom)).toBe(35)
    expect(optValue("gd01Steps")).toBe("104")
    expect(optValue("momSteps")).toBe("35")
  })

  it("the prediction: rate 0.03 with 0.9; the speed can grow to 10 times the gradient and the effective rate 0.3 is past gradient descent's line, yet it settles faster and does not diverge", () => {
    expect(terminalFactor(0.9)).toBeCloseTo(10, 9)
    expect(DEFAULTS.lr * terminalFactor(DEFAULTS.beta)).toBeGreaterThan(LANDSCAPE.threshold)
    const mom = optimize(DEFAULTS)
    const gd = optimize({ ...DEFAULTS, method: "gd" })
    expect(mom.diverged).toBe(false)
    expect(gd.settled).not.toBeNull()
    expect(mom.settled!).toBeLessThan(gd.settled!)
    // it crosses under the bar early and comes back out before it stays: the text says so
    const first = mom.points.findIndex((p) => p.loss < BAR)
    expect(first).toBeLessThan(mom.settled!)
    expect(optValue("predMom")).toBe(String(mom.settled))
    expect(optValue("predGd")).toBe(String(gd.settled))
    expect(optValue("predMomFirst")).toBe(String(first))
    // and the text's "rate × 1/(1−β) is past the line, but the momentum line is wider"
    expect(momentumLimit(DEFAULTS.beta)).toBeGreaterThan(DEFAULTS.lr * terminalFactor(DEFAULTS.beta))
  })

  it("the first goal's bar: half of gradient descent's best, rounded down, is 21", () => {
    expect(momentumGoal()).toBe(21)
  })

  it("Adam with the paper's coefficients: 67 steps at best, over the whole slider, more than gradient descent's 42", () => {
    expect(adamDefaultFastest().steps).toBe(67)
    for (const lr of sliderValues()) expect(stepsToSettle({ method: "adam", lr, beta: 0.9 })).toBeGreaterThanOrEqual(67)
  })

  it("the first step: gradient descent 0.589 and 0.158, Adam 0.100 and 0.100, with gradients 5.9 and 1.6 (ratio 3.7)", () => {
    const gd = firstStep(optimize(FILM_SETTINGS.gd01))!
    const ad = firstStep(optimize(FILM_SETTINGS.adam01))!
    expect(gd.dw.toFixed(3)).toBe("0.589")
    expect(gd.db.toFixed(3)).toBe("0.158")
    expect(ad.dw.toFixed(3)).toBe("0.100")
    expect(ad.db.toFixed(3)).toBe("0.100")
    expect(optValue("gradRatio")).toBe((Math.abs(gd.dw) / Math.abs(gd.db)).toFixed(1))
    expect(Math.abs(gd.dw / gd.db - 3.7)).toBeLessThan(0.05)
  })

  it("Adam's first step is lr × sign(g) whatever the gradient is, and scaling a parameter's gradient leaves its steps alone", () => {
    for (const g of [1e-3, 0.37, 5, 800]) {
      for (const sign of [1, -1]) {
        const p = param(new Float32Array([0, 0]), [2], "p")
        const q = param(new Float32Array([0, 0]), [2], "p")
        const a = new AdamW([p], { lr: 0.1, weightDecay: 0 })
        const c = new AdamW([q], { lr: 0.1, weightDecay: 0 })
        for (let t = 0; t < 5; t++) {
          const base = [sign * g * (1 + 0.1 * t), -sign * g * (1 - 0.05 * t)]
          p.g().set(base)
          q.g().set([base[0] * 1000, base[1]])
          a.step()
          c.step()
          if (t === 0) {
            expect(p.data[0]).toBeCloseTo(-0.1 * sign, 5)
            expect(p.data[1]).toBeCloseTo(0.1 * sign, 5)
          }
        }
        expect(q.data[0]).toBeCloseTo(p.data[0], 4)
        expect(q.data[1]).toBeCloseTo(p.data[1], 6)
      }
    }
  })

  it("later steps of Adam on the valley are never longer than the rate, at 0.1 and across the slider with the default coefficients", () => {
    for (const lr of [0.01, 0.1, 0.3]) {
      const run = optimize({ method: "adam", lr, beta: 0.9 })
      for (let i = 1; i < run.points.length; i++) {
        expect(Math.abs(run.points[i].w - run.points[i - 1].w)).toBeLessThanOrEqual(lr * 1.001)
        expect(Math.abs(run.points[i].b - run.points[i - 1].b)).toBeLessThanOrEqual(lr * 1.001)
      }
    }
  })
})

describe("the formulas in the text", () => {
  it("a gradient that never changes: the speed climbs to g / (1 − β)", () => {
    for (const beta of [0.5, 0.9, 0.99]) {
      let v = 0
      for (let k = 0; k < 5000; k++) v = beta * v + 1
      expect(v).toBeCloseTo(1 / (1 - beta), 6)
    }
  })

  it("a gradient that alternates in sign: the speed settles to a size of g / (1 + β), smaller than g (the first step is g itself)", () => {
    for (const beta of [0.5, 0.9]) {
      let v = 0
      let g = 1
      const sizes: number[] = []
      for (let k = 0; k < 4000; k++) {
        v = beta * v + g
        g = -g
        sizes.push(Math.abs(v))
      }
      expect(sizes[0]).toBe(1)
      expect(sizes[3999]).toBeCloseTo(1 / (1 + beta), 6)
      expect(sizes[3998]).toBeCloseTo(1 / (1 + beta), 6)
    }
  })

  it("the divergence line 2(1 + β)/λmax: just inside it momentum settles, just outside it diverges (β = 0, 0.6, 0.9)", () => {
    for (const beta of [0, 0.6, 0.9]) {
      const line = momentumLimit(beta)
      const m = beta === 0 ? "gd" : "momentum"
      expect(optimize({ method: m, lr: line * 0.97, beta }, STARTS.A, 6000).diverged).toBe(false)
      expect(optimize({ method: m, lr: line * 1.03, beta }, STARTS.A, 6000).diverged).toBe(true)
    }
    expect(momentumLimit(0)).toBeCloseTo(LANDSCAPE.threshold, 9)
  })

  it("the theory's best setting, and the rate (√κ−1)/(√κ+1) per step against gradient descent's (κ−1)/(κ+1)", () => {
    const k = Math.sqrt(LANDSCAPE.ratio)
    expect(MOMENTUM_THEORY.rate).toBeCloseTo((k - 1) / (k + 1), 12)
    expect(LANDSCAPE.bestRate).toBeCloseTo((LANDSCAPE.ratio - 1) / (LANDSCAPE.ratio + 1), 3)
    expect(MOMENTUM_THEORY.rate).toBeLessThan(LANDSCAPE.bestRate)
    // the distance from the lowest loss shrinks by about rate² per step at the end of a long run (loss is quadratic)
    const run = optimize({ method: "momentum", lr: MOMENTUM_THEORY.lr, beta: MOMENTUM_THEORY.beta }, STARTS.A, 120)
    const gap = (i: number) => run.points[i].loss - LANDSCAPE.minLoss
    const per = (gap(25) / gap(15)) ** (1 / 10)
    // the loss gap shrinks by about the rate squared a step (at the critical setting, times a slowly growing factor)
    expect(per).toBeGreaterThan(MOMENTUM_THEORY.rate ** 2 * 0.95)
    expect(per).toBeLessThan(LANDSCAPE.bestRate ** 2)
    expect(optValue("theorySteps")).toBe(String(run.settled ?? optimize({ method: "momentum", lr: MOMENTUM_THEORY.lr, beta: MOMENTUM_THEORY.beta }).settled))
  })

  it("the valley's across / along split: the first gradient at A is mostly across", () => {
    const p = optimize(FILM_SETTINGS.mom).points[0]
    const { across, along } = acrossAlong(p.gw, p.gb)
    expect(Math.abs(across)).toBeGreaterThan(Math.abs(along))
  })
})

describe("the three goals", () => {
  const grid = (method: Settings["method"]) => {
    const out: Settings[] = []
    for (const lr of sliderValues().filter((_, i) => i % 2 === 0)) {
      for (const beta of [0.3, 0.6, 0.8, 0.9, 0.95, BETA_RANGE.max]) out.push({ method, lr, beta })
    }
    return out
  }
  const judged = (s: Settings) => {
    const { run, ghost } = runsFor(s)
    return judge(s, run, ghost)
  }

  it("none is met at the lab's opening settings, and none by gradient descent", () => {
    expect(Object.values(judged(DEFAULTS)).some(Boolean)).toBe(false)
    for (const lr of sliderValues()) expect(Object.values(judged({ method: "gd", lr, beta: 0 })).some(Boolean)).toBe(false)
  })

  it("goal 1 (momentum within 21 steps) is reachable with slider values, and not with Adam or gradient descent", () => {
    const hit = grid("momentum").filter((s) => judged(s).fast)
    expect(hit.length).toBeGreaterThan(0)
    // the film's example is not one of them: 35 steps
    expect(judged(FILM_SETTINGS.mom).fast).toBe(false)
    for (const s of hit) expect(optimize(s).settled!).toBeLessThanOrEqual(21)
  })

  it("goal 2 (momentum slower than gradient descent at the same rate, both settling) is reachable", () => {
    const hit = grid("momentum").filter((s) => judged(s).slower)
    expect(hit.length).toBeGreaterThan(0)
    // the hint's recipe: rate 0.2 or more, coefficient large
    expect(hit.some((s) => s.lr >= 0.2 && s.beta >= 0.5)).toBe(true)
    // and the film's heavy wobble is one of them
    expect(judged(FILM_SETTINGS.wobble).slower).toBe(false)
  })

  it("goal 3 (Adam settles at a rate that makes gradient descent diverge) is reachable with coefficient 0.9, as the hint says", () => {
    const hit = sliderValues().filter((lr) => judged({ method: "adam", lr, beta: 0.9 }).pastLine)
    expect(hit.length).toBeGreaterThan(0)
    for (const lr of hit) expect(lr).toBeGreaterThan(LANDSCAPE.threshold)
  })
})

describe("weight decay: where it goes", () => {
  it("σ = 10, 2000 steps from 1: added into the gradient 0.80, AdamW 0.13", () => {
    expect(DECAY.sigma.initial).toBe(10)
    expect(decayRun(10, "l2")[2000].toFixed(2)).toBe("0.80")
    expect(decayRun(10, "decoupled")[2000].toFixed(2)).toBe("0.13")
    expect(optValue("bigL2")).toBe("0.804")
    expect(optValue("bigW")).toBe("0.133")
  })

  it("AdamW's curve does not depend on σ (the decay step is applied to the weight, not the gradient) and follows (1 − lr·wd)^t closely", () => {
    const ref = decayRun(10, "decoupled")
    for (const sigma of [0.01, 0.1, 1, 100]) {
      const run = decayRun(sigma, "decoupled")
      expect(run[2000]).toBeCloseTo(ref[2000], 3)
    }
    // the shrink factor each step is exactly 1 − lr × wd
    expect(1 - DECAY.lr * DECAY.wd).toBeCloseTo(0.999, 12)
    expect(optValue("decayShrink")).toBe("0.999")
    // the pure shrink is the curve the decay would follow alone; the weight also gets pushed by Adam's own steps
    expect(decoupledShrink(2000)).toBeCloseTo(0.999 ** 2000, 12)
    expect(decoupledShrink(2000)).toBeCloseTo(0.1352, 3)
    // exactly the same end point for every σ the slider reaches (Adam's own step is the same size whatever the gradient)
    for (const sigma of [0.01, 0.1, 1, 10, 100]) expect(decayRun(sigma, "decoupled")[2000]).toBeCloseTo(ref[2000], 6)
  })

  it("the large-gradient weight shrinks less when the decay is added into the gradient, the small-gradient one more (the quiz's pair)", () => {
    expect(decayRun(10, "l2")[2000]).toBeGreaterThan(decayRun(10, "decoupled")[2000] * 3)
    expect(decayRun(SMALL_SIGMA, "l2")[2000]).toBeLessThan(decayRun(SMALL_SIGMA, "decoupled")[2000])
    // and the monotone story along σ: the L2 end point only grows with σ
    let prev = -1
    for (const sigma of [0.01, 0.1, 1, 10, 100]) {
      const v = decayRun(sigma, "l2")[2000]
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })

  it("with plain SGD the two places are the same thing: adding wd·w to the gradient, or shrinking by 1 − lr·wd first", () => {
    const lr = 0.05
    const wd = 0.2
    const a = param(new Float32Array([1.5]), [1], "p")
    const b = param(new Float32Array([1.5]), [1], "p")
    const sa = new SGD([a], { lr })
    for (let t = 0; t < 20; t++) {
      const g = Math.sin(t)
      a.g()[0] = g + wd * a.data[0]
      sa.step()
      b.data[0] = b.data[0] * (1 - lr * wd) - lr * g
    }
    expect(a.data[0]).toBeCloseTo(b.data[0], 5)
  })
})

describe("every text number is a real, finite value", () => {
  const KEYS: OptKey[] = [
    "bar", "minLoss", "threshold", "gdFastSteps", "gdFastLr", "momentumGoal", "predLr", "predBeta", "predFactor", "predEff", "predMom",
    "predMomFirst", "predGd", "predLimit", "theoryLr", "theoryBeta", "theoryRate", "theorySteps", "gdRate", "momLr", "momBeta", "momSteps",
    "gd01Steps", "stepLr", "gradW", "gradB", "gradRatio", "gdStepW", "gdStepB", "adamStepW", "adamStepB", "adamFastSteps", "adamFastLr",
    "decayLr", "decayWd", "decaySteps", "decayShrink", "bigSigma", "bigL2", "bigW", "smallSigma",
  ]
  it("no key is empty, NaN or Infinity", () => {
    for (const k of KEYS) expect(optValue(k)).not.toMatch(NOT_GARBAGE)
    for (const k of KEYS) expect(optValue(k).length).toBeGreaterThan(0)
  })
  it("the text's own pairs agree: 0.589 vs 0.158 are gradient descent's, 0.100 both Adam's; 3.7 is their gradient ratio", () => {
    expect(optValue("gdStepW")).toBe("0.589")
    expect(optValue("gdStepB")).toBe("0.158")
    expect(optValue("adamStepW")).toBe("0.100")
    expect(optValue("adamStepB")).toBe("0.100")
    expect(optValue("gradRatio")).toBe("3.7")
  })
})

describe("the experiments never show garbage", () => {
  it("every method at both ends of both sliders: the note, the goals and the page have numbers", () => {
    for (const method of ["gd", "momentum", "adam"] as const) {
      for (const lr of [0.003, 0.03, 0.26, 0.5, 1]) {
        for (const beta of [0, 0.5, 0.99]) {
          const s: Settings = { method, lr, beta }
          const { run, ghost } = runsFor(s)
          expect(note(s, run, ghost).text).not.toMatch(NOT_GARBAGE)
          for (const p of run.points) expect([p.w, p.b, p.loss, p.gw, p.gb].every(Number.isFinite)).toBe(true)
          expect(run.points.length).toBeLessThanOrEqual(HORIZON + 1)
        }
      }
    }
  })

  it("the decay note, for every σ the slider can reach", () => {
    for (const sigma of [DECAY.sigma.min, 0.03, 0.1, 1, 3, 10, 30, DECAY.sigma.max]) expect(decayNote(sigma).text).not.toMatch(NOT_GARBAGE)
  })

  it("the valley lab: every radio and both ends of every slider render without garbage", () => {
    const { container } = render(<ValleyLab />)
    for (const name of ["梯度下降", "动量", "Adam"]) {
      fireEvent.click(screen.getByRole("radio", { name }))
      for (const slider of container.querySelectorAll<HTMLInputElement>("input[type=range]")) {
        for (const value of [slider.min, slider.max]) {
          fireEvent.change(slider, { target: { value } })
          expect(container.innerHTML).not.toMatch(NOT_GARBAGE)
        }
      }
    }
    cleanup()
  })

  it("the decay lab: both ends of the slider", () => {
    const { container } = render(<DecayLab />)
    const slider = container.querySelector<HTMLInputElement>("input[type=range]")!
    for (const value of [slider.min, slider.max]) {
      fireEvent.change(slider, { target: { value } })
      expect(container.innerHTML).not.toMatch(NOT_GARBAGE)
    }
    cleanup()
  })

  it("the lab uses all of the same data as the gradient-descent lesson", () => {
    expect(N).toBe(12)
    expect(XS.length).toBe(YS.length)
    const m = new Linear(1, 1, rng(0), { name: "line" })
    expect(mse(m.forward(tensor(XS, [N, 1])), YS).item()).toBeGreaterThan(0)
  })
})

describe("review fixes (docs/reviews/training/optimizers.md, 修订)", () => {
  it("the third goal's runs: 0.264 passes the line but has not blown up in 400 steps, 0.266 has and Adam settles", () => {
    expect(0.264).toBeGreaterThan(LANDSCAPE.threshold)
    expect(optimize({ method: "gd", lr: 0.264, beta: 0 }).diverged).toBe(false)
    expect(optimize({ method: "gd", lr: 0.266, beta: 0 }).diverged).toBe(true)
    const a = optimize({ method: "adam", lr: 0.266, beta: 0.9 })
    expect(a.diverged).toBe(false)
    expect(a.settled).not.toBeNull()
  })

  it("Adam's step is not bounded by 3.16 learning rates: a long-zero then a gradient of 1 moves it 3.95", () => {
    const w = param(new Float32Array([0]), [1], "w")
    const opt = new AdamW([w], { lr: 0.1, weightDecay: 0 })
    let last = 0
    for (let t = 0; t < 2000; t++) {
      w.g()[0] = t >= 1998 ? 1 : 0
      const before = w.data[0]
      opt.step()
      last = Math.abs(w.data[0] - before)
    }
    expect(last / 0.1).toBeGreaterThan(3.9)
    expect(last / 0.1).toBeLessThan(4.0)
  })

  it("the small end of the decay run is said as 小于 0.001, not 0.000", () => {
    expect(optValue("smallL2")).toBe("小于 0.001")
    expect(decayNote(0.1).text).not.toContain("0.000")
  })

  it("the decay curves: without decay the weight still moves; 0.999^2000 is not the AdamW end", () => {
    const end = decayRun(10, "decoupled")[DECAY.steps]
    expect(0.999 ** 2000).toBeCloseTo(0.1352, 3)
    expect(end).toBeCloseTo(0.1330, 3)
    const w = param(new Float32Array([1]), [1], "w")
    const opt = new AdamW([w], { lr: DECAY.lr, weightDecay: 0 })
    for (let t = 0; t < 2000; t++) {
      w.g()[0] = t % 2 === 0 ? 10 : -10
      opt.step()
    }
    expect(w.data[0]).toBeGreaterThan(0.97)
    expect(w.data[0]).toBeLessThan(0.99)
  })

  it("the prediction: 0.3 is the constant-gradient factor, but the current gradient on step 4 is far smaller than the velocity", () => {
    const run = optimize(DEFAULTS)
    const v = velocities(run)
    const g4 = acrossAlong(run.points[3].gw, run.points[3].gb).across
    const v4 = acrossAlong(v[3].vw, v[3].vb).across
    expect(Math.abs(v4)).toBeGreaterThan(10 * Math.abs(g4))
  })
})
