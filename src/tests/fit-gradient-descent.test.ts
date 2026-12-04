/**
 * The maths behind fit/gradient-descent (src/widgets/fit): the engine's gradient is the analytic one, the
 * learning-rate thresholds behave as docs/facts/fit.md rows 4–7 say, and every goal of the challenge is out of
 * reach by default but reachable with some setting the slider can actually produce.
 */
import { describe, expect, it } from "vitest"
import {
  BEST,
  DEFAULT_LR,
  GOALS,
  HESSIAN,
  LANDSCAPE,
  PREDICT_FACTOR,
  STARTS,
  XS,
  advance,
  engineLoss,
  engineStep,
  gradAt,
  lossAt,
  risingSteps,
  sliderValues,
  startRun,
  stepsToReach,
  type Run,
  type StartId,
} from "@/widgets/fit/descent"
import { judge, note } from "@/widgets/fit/DescentLab"
import { fastestFromA } from "@/widgets/fit/GdNumbers"
import { oneStep } from "@/widgets/fit/OneStepLab"
import { f3 } from "@/widgets/fit/format"

const A = STARTS.A
const close = (a: number, b: number, tol = 1e-4) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)))
const last = (r: Run) => r.points[r.points.length - 1]

/** Coordinates of (w, b) − best along the steepest and the flattest direction. */
function components(w: number, b: number) {
  const dw = w - BEST.w
  const db = b - BEST.b
  return { steep: dw * LANDSCAPE.steepDir[0] + db * LANDSCAPE.steepDir[1], flat: dw * LANDSCAPE.flatDir[0] + db * LANDSCAPE.flatDir[1] }
}

describe("the engine's step is gradient descent on the analytic loss", () => {
  const where = [...Object.values(STARTS), { w: 0, b: 0 }, { w: 2.2, b: -1.3 }, BEST]
  it("loss and gradient match the closed forms of 推导 B", () => {
    for (const { w, b } of where) {
      const s = engineStep(w, b, 0)
      const g = gradAt(w, b)
      close(s.loss, lossAt(w, b))
      close(s.gw, g.gw)
      close(s.gb, g.gb)
      close(engineLoss(w, b), lossAt(w, b))
    }
  })
  it("the gradient matches a finite difference", () => {
    const h = 1e-5
    for (const { w, b } of where) {
      const g = gradAt(w, b)
      close(g.gw, (lossAt(w + h, b) - lossAt(w - h, b)) / (2 * h), 1e-6)
      close(g.gb, (lossAt(w, b + h) - lossAt(w, b - h)) / (2 * h), 1e-6)
    }
  })
  it("one step is parameters − learning rate × gradient", () => {
    const s = engineStep(A.w, A.b, 0.1)
    close(s.nextW, A.w - 0.1 * s.gw, 1e-6)
    close(s.nextB, A.b - 0.1 * s.gb, 1e-6)
  })
  it("the lowest point has zero gradient and the Hessian's eigenvalues are the two curvatures", () => {
    const g = gradAt(BEST.w, BEST.b)
    close(g.gw, 0, 1e-9)
    close(g.gb, 0, 1e-9)
    for (const [l, v] of [[LANDSCAPE.steep, LANDSCAPE.steepDir], [LANDSCAPE.flat, LANDSCAPE.flatDir]] as const) {
      close(HESSIAN.ww * v[0] + HESSIAN.wb * v[1], l * v[0], 1e-9)
      close(HESSIAN.wb * v[0] + HESSIAN.bb * v[1], l * v[1], 1e-9)
    }
    // L − Lmin = ½ Σ λ c² (推导 C)
    for (const { w, b } of where) {
      const c = components(w, b)
      close(lossAt(w, b) - LANDSCAPE.minLoss, 0.5 * (LANDSCAPE.steep * c.steep ** 2 + LANDSCAPE.flat * c.flat ** 2), 1e-9)
    }
  })
  it("the data make a long, narrow valley (x not centred on 0)", () => {
    expect(Math.min(...XS)).toBeGreaterThanOrEqual(0)
    expect(LANDSCAPE.ratio).toBeGreaterThan(10)
  })
})

describe("learning-rate thresholds (facts rows 4–6)", () => {
  const T = LANDSCAPE.threshold
  for (const id of Object.keys(STARTS) as StartId[]) {
    const s = STARTS[id]
    it(`from ${id}: just under 2/λmax converges, every step lowering the loss`, () => {
      const r = advance(startRun(s.w, s.b), 0.98 * T, 2000)
      expect(r.diverged).toBe(false)
      for (let i = 1; i < r.points.length; i++) expect(r.points[i].loss).toBeLessThanOrEqual(r.points[i - 1].loss + 1e-6)
      expect(last(r).loss - LANDSCAPE.minLoss).toBeLessThan(1e-4)
    })
    it(`from ${id}: just over 2/λmax diverges`, () => {
      const r = advance(startRun(s.w, s.b), 1.02 * T, 2000)
      expect(r.diverged).toBe(true)
      expect(r.points.every((p) => Number.isFinite(p.loss) && Number.isFinite(p.w) && Number.isFinite(p.b))).toBe(true)
    })
  }
  it("between 1/λmax and 2/λmax the steep component changes sign every step and shrinks", () => {
    const r = advance(startRun(STARTS.B.w, STARTS.B.b), (LANDSCAPE.overshoot + T) / 2, 8)
    const c = r.points.map((p) => components(p.w, p.b).steep)
    for (let i = 1; i < c.length; i++) {
      expect(Math.sign(c[i])).toBe(-Math.sign(c[i - 1]))
      expect(Math.abs(c[i])).toBeLessThan(Math.abs(c[i - 1]))
    }
  })
  it("below 1/λmax it never overshoots: the steep component keeps its sign", () => {
    const r = advance(startRun(STARTS.B.w, STARTS.B.b), 0.9 * LANDSCAPE.overshoot, 4)
    const c = r.points.map((p) => components(p.w, p.b).steep)
    expect(c.every((v) => Math.sign(v) === Math.sign(c[0]))).toBe(true)
  })
  it("each component is multiplied by 1 − ηλ per step (row 4)", () => {
    const lr = 0.2
    const s = engineStep(A.w, A.b, lr)
    const c0 = components(s.w, s.b)
    const c1 = components(s.nextW, s.nextB)
    close(c1.steep, (1 - lr * LANDSCAPE.steep) * c0.steep, 1e-5)
    close(c1.flat, (1 - lr * LANDSCAPE.flat) * c0.flat, 1e-5)
  })
  it("a run at any learning rate never shows NaN or Infinity", () => {
    for (const lr of [0.003, 0.3, 1]) {
      const r = advance(startRun(STARTS.B.w, STARTS.B.b), lr, 1000)
      expect(r.points.every((p) => [p.loss, p.w, p.b, p.gw, p.gb].every(Number.isFinite))).toBe(true)
    }
  })
})

describe("the prediction", () => {
  it(`× ${PREDICT_FACTOR} crosses the threshold and diverges; half of that converges faster`, () => {
    expect(DEFAULT_LR * PREDICT_FACTOR).toBeGreaterThan(LANDSCAPE.threshold)
    expect(advance(startRun(A.w, A.b), DEFAULT_LR * PREDICT_FACTOR, 200).diverged).toBe(true)
    const slow = stepsToReach(A.w, A.b, DEFAULT_LR, GOALS.quick.loss, 2000)
    const half = stepsToReach(A.w, A.b, DEFAULT_LR * (PREDICT_FACTOR / 2), GOALS.quick.loss, 2000)
    expect(half).toBeLessThan(slow)
  })
})

describe("the challenge's goals", () => {
  const lrs = sliderValues()
  const run = (lr: number, steps: number, start: StartId = "A") => advance(startRun(STARTS[start].w, STARTS[start].b), lr, steps)

  it("none is met at the default setting, before or after walking", () => {
    for (const steps of [0, 1, 10, GOALS.quick.steps, 200]) {
      const j = judge(run(DEFAULT_LR, steps), "A", DEFAULT_LR)
      expect([j.quick, j.diverge, j.fast]).toEqual([false, false, false])
    }
  })
  it("goal 1 is reachable", () => {
    const ok = lrs.filter((lr) => judge(run(lr, GOALS.quick.steps), "A", lr).quick)
    expect(ok.length).toBeGreaterThan(20)
    expect(ok).toContain(0.15)
  }, 60_000)
  it("goal 2 is reachable just above the threshold, and never below it", () => {
    const above = lrs.find((lr) => lr > LANDSCAPE.threshold)!
    expect(judge(run(above, 100), "A", above).diverge).toBe(true)
    for (const lr of lrs.filter((v) => v < LANDSCAPE.threshold && v > 0.1)) expect(risingSteps(run(lr, 100))).toBe(0)
  })
  it("goal 3 needs a rate close to the best one, and agrees with the convergence rate of row 7", () => {
    const steps = (lr: number) => stepsToReach(A.w, A.b, lr, GOALS.fast.loss, 300)
    const ok = lrs.filter((lr) => steps(lr) <= GOALS.fast.steps)
    expect(ok.length).toBeGreaterThan(0)
    // only a narrow band just below the threshold works
    expect(Math.min(...ok)).toBeGreaterThan(0.85 * LANDSCAPE.bestLr)
    expect(Math.max(...ok)).toBeLessThan(LANDSCAPE.threshold)
    expect(judge(run(ok[0], GOALS.fast.steps), "A", ok[0]).fast).toBe(true)
    // at the best rate itself the count is the formula's (within a step of float32 rounding) …
    expect(Math.abs(steps(LANDSCAPE.bestLr) - GOALS.fast.steps)).toBeLessThanOrEqual(1)
    // … and no fixed rate on the slider is much faster than that bound
    expect(Math.min(...lrs.map(steps))).toBeGreaterThanOrEqual(0.9 * GOALS.fast.steps)
    // the text's 「略小一点可能少走一两步」: the search the page runs finds the fastest rate on the whole slider
    const fastest = fastestFromA()
    expect(fastest.steps).toBe(Math.min(...lrs.map(steps)))
    expect(fastest.lr).toBeLessThan(LANDSCAPE.bestLr)
    expect(GOALS.fast.steps - fastest.steps).toBeGreaterThanOrEqual(1)
    expect(GOALS.fast.steps - fastest.steps).toBeLessThanOrEqual(3)
  }, 60_000)
  it("goal 3 does not count a run whose learning rate changed", () => {
    const ok = lrs.find((lr) => stepsToReach(A.w, A.b, lr, GOALS.fast.loss, 300) <= GOALS.fast.steps)!
    const mixed = advance(advance(startRun(A.w, A.b), 0.1, 1), ok, GOALS.fast.steps)
    expect(judge(mixed, "A", ok).fast).toBe(false)
  })
  it("goals 1 and 3 count only from A", () => {
    expect(judge(run(0.24, 60, "C"), "C", 0.24)).toMatchObject({ quick: false, fast: false })
  })
})

describe("the step-through's four panes agree", () => {
  it("the formula's sums give the engine's gradient to the digits shown", () => {
    const { r, after } = oneStep()
    const n = XS.length
    expect(f3((2 / n) * r.err.reduce((s, e, i) => s + e * XS[i], 0))).toBe(f3(r.gw))
    expect(f3((2 / n) * r.err.reduce((s, e) => s + e, 0))).toBe(f3(r.gb))
    expect(f3(r.err.reduce((s, e) => s + e * e, 0) / n)).toBe(f3(r.loss))
    expect(after.loss).toBeLessThan(r.loss)
  })
})

describe("the note under the experiment", () => {
  it("just over the threshold, while the loss still falls, it says the run will diverge, not that the jumps shrink", () => {
    for (const lr of [0.264, 0.27]) {
      const r = advance(startRun(A.w, A.b), lr, 3)
      const p = r.points
      expect(p[p.length - 1].loss).toBeLessThan(p[p.length - 2].loss) // still falling …
      const n = note(r, lr)
      expect(n.tone).toBe("bad")
      expect(n.text).toContain("迟早发散")
      expect(n.text).not.toContain("幅度在缩小")
    }
  })
  it("below the threshold, a zigzag is called shrinking", () => {
    const r = advance(startRun(A.w, A.b), 0.24, 6)
    expect(note(r, 0.24).text).toContain("幅度在缩小")
  })
  it("after the rate changed, it says which rate the warning is about", () => {
    const r = advance(startRun(A.w, A.b), 0.3, 3)
    expect(note(r, 0.1).text).toContain("现在滑条上是 0.1")
  })
})
