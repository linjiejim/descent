/**
 * The maths behind generalize/overfitting (src/widgets/generalize/overfit.ts and its two experiments): the fits are
 * real least squares (against the normal equations), the 11th degree threads all twelve points, training loss never
 * rises with the degree, gradient descent in closed form is the same as stepping (in doubles and in the engine), the
 * goals are reachable with values the sliders produce, and every number the text quotes is the one the experiments
 * show. Facts: docs/facts/generalize/overfitting.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { Linear, mse, rng, sgdStep, tensor } from "@/engine"
import {
  BASE_N,
  DATA_RECIPE,
  DEGREES,
  GD,
  GD_CURVATURE,
  GD_CURVE,
  GD_MARKS,
  GD_STEPS,
  GOALS,
  MAX_DEGREE,
  MORE_NEEDS,
  NEW_X,
  NEW_Y,
  NOISE_FLOOR,
  N_OPTIONS,
  SWEEP,
  TRAIN_X,
  TRAIN_Y,
  ZERO,
  basisRow,
  evalPoly,
  fitOf,
  gdAt,
  gdCoef,
  gdIterate,
  mseOf,
  nonIncreasing,
  symmetricEigen,
  truth,
} from "./overfit"
import { fBar, fLoss, fSteps, fTimes } from "./overfit-format"
import { OverfitLab, bestFit, judge, note, verdict } from "./OverfitLab"
import { OUTSIDE_X, overfitValue } from "./OverfitNumbers"
import { TrainLongerLab, trainNote } from "./TrainLongerLab"

const base = { x: TRAIN_X.slice(0, BASE_N), y: TRAIN_Y.slice(0, BASE_N) }

describe("the data", () => {
  it("is 96 training points and 60 new ones, from a fixed seed, in 0…1", () => {
    expect(TRAIN_X.length).toBe(96)
    expect(NEW_X.length).toBe(60)
    expect(DATA_RECIPE).toMatchObject({ seed: 22, nBase: 12, nMax: 96, nNew: 60, noise: 0.3 })
    for (const x of [...TRAIN_X, ...NEW_X]) expect(x >= 0 && x <= 1).toBe(true)
    for (const v of [...TRAIN_X, ...TRAIN_Y, ...NEW_X, ...NEW_Y]) expect(Math.round(v * 100) / 100).toBeCloseTo(v, 12)
    expect(N_OPTIONS).toEqual([12, 24, 36, 48, 60, 72, 84, 96])
  })

  it("the first twelve sit one per twelfth of 0…1: twelve distinct x", () => {
    base.x.forEach((x, i) => {
      expect(x).toBeGreaterThanOrEqual(i / 12)
      expect(x).toBeLessThanOrEqual((i + 1) / 12)
    })
    expect(new Set(base.x).size).toBe(12)
  })

  it("the curve itself scores 0.091 on the new points: what no fit can be expected to remove (noise variance 0.09)", () => {
    expect(fLoss(NOISE_FLOOR.test)).toBe("0.091")
    expect(fLoss(DATA_RECIPE.noise ** 2)).toBe("0.090")
    expect(overfitValue("floor")).toBe("0.091")
  })
})

describe("the fits", () => {
  it("are least squares: the gradient of the training loss is zero at every fit (normal equations)", () => {
    for (const n of N_OPTIONS)
      for (const d of DEGREES) {
        const f = fitOf(d, n)
        const xs = TRAIN_X.slice(0, n)
        const ys = TRAIN_Y.slice(0, n)
        const grad = new Array(d + 1).fill(0)
        xs.forEach((x, i) => {
          const row = basisRow(x, d)
          const e = evalPoly(f.coef, x) - ys[i]
          row.forEach((r, k) => (grad[k] += (2 / n) * e * r))
        })
        for (const g of grad) expect(Math.abs(g)).toBeLessThan(1e-8)
        expect(Number.isFinite(f.train) && Number.isFinite(f.test)).toBe(true)
      }
  })

  it("the Legendre basis spans the same curves as 1, x, …, x^d: the fit equals the monomial least squares", () => {
    // 3rd degree, solved with powers of x through the normal equations (small enough to be well conditioned)
    const A = base.x.map((x) => [1, x, x * x, x * x * x])
    const AtA = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => A.reduce((s, r) => s + r[i] * r[j], 0)))
    const Aty = [0, 1, 2, 3].map((i) => A.reduce((s, r, k) => s + r[i] * base.y[k], 0))
    // Gaussian elimination
    const M = AtA.map((r, i) => [...r, Aty[i]])
    for (let c = 0; c < 4; c++)
      for (let r = c + 1; r < 4; r++) {
        const f = M[r][c] / M[c][c]
        for (let k = c; k < 5; k++) M[r][k] -= f * M[c][k]
      }
    const c = new Array(4).fill(0)
    for (let r = 3; r >= 0; r--) c[r] = (M[r][4] - [0, 1, 2, 3].slice(r + 1).reduce((s, k) => s + M[r][k] * c[k], 0)) / M[r][r]
    for (const x of [0, 0.13, 0.5, 0.77, 1]) expect(evalPoly(fitOf(3, 12).coef, x)).toBeCloseTo(c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3, 8)
  })

  it("the Legendre basis is far better conditioned than the powers of x for the 11th degree on the twelve points", () => {
    const cond = (rows: number[][]) => {
      const G = rows[0].map((_, i) => rows[0].map((__, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)))
      const v = symmetricEigen(G).values.map(Math.abs)
      return Math.max(...v) / Math.min(...v)
    }
    const leg = cond(base.x.map((x) => basisRow(x, 11)))
    const pow = cond(base.x.map((x) => Array.from({ length: 12 }, (_, k) => x ** k)))
    expect(pow / leg).toBeGreaterThan(1e6)
  })

  it("the 11th degree on twelve points goes through every one of them: training loss 0", () => {
    const f = fitOf(MAX_DEGREE, BASE_N)
    base.x.forEach((x, i) => expect(Math.abs(evalPoly(f.coef, x) - base.y[i])).toBeLessThan(1e-9))
    expect(f.train).toBeLessThanOrEqual(ZERO)
    expect(fLoss(f.train)).toBe("0")
    // and only there: every lower degree, every larger training set, leaves some loss
    for (const d of DEGREES.slice(0, -1)) expect(fitOf(d, BASE_N).train).toBeGreaterThan(1e-4)
    for (const n of N_OPTIONS.slice(1)) expect(fitOf(MAX_DEGREE, n).train).toBeGreaterThan(0.04)
  })

  it("training loss never rises with the degree, on every training set", () => {
    for (const n of N_OPTIONS) expect(nonIncreasing(DEGREES.map((d) => fitOf(d, n).train))).toBe(true)
  })

  it("on twelve points the new-data loss falls to the 3rd degree (0.104) and rises every degree after, to 8.83 at the 11th, 85 times", () => {
    const test = DEGREES.map((d) => fitOf(d, BASE_N).test)
    for (let d = 1; d <= 3; d++) expect(test[d]).toBeLessThan(test[d - 1])
    for (let d = 4; d <= MAX_DEGREE; d++) expect(test[d]).toBeGreaterThan(test[d - 1])
    expect(SWEEP.best.degree).toBe(3)
    expect(fLoss(SWEEP.best.test)).toBe("0.104")
    expect(fLoss(SWEEP.best.train)).toBe("0.101")
    expect(fLoss(SWEEP.memorized.test)).toBe("8.83")
    expect(fTimes(SWEEP.memorized.test / SWEEP.best.test)).toBe("85")
  })

  it("the straight line: training loss 0.426, new data 0.275 (the first quiz)", () => {
    expect(fLoss(SWEEP.line.train)).toBe("0.426")
    expect(fLoss(SWEEP.line.test)).toBe("0.275")
  })

  it("the prediction: the 11th degree on 96 points, training loss up from 0 to 0.104, new-data loss down from 8.83 to 0.104", () => {
    const f = fitOf(MAX_DEGREE, 96)
    expect(f.train).toBeGreaterThan(0.1)
    expect(fLoss(f.train)).toBe("0.104")
    expect(fLoss(f.test)).toBe("0.104")
    expect(f.test).toBeLessThan(SWEEP.memorized.test / 50)
    // close to the best degree on twelve points, as the summary says
    expect(Math.abs(f.test - SWEEP.best.test)).toBeLessThan(0.002)
  })

  it("outside 0…1 the 3rd degree is far off: at x = 1.2 it gives 5.50, the curve 0.95", () => {
    expect(OUTSIDE_X).toBe(1.2)
    expect(evalPoly(SWEEP.best.coef, 1.2).toFixed(2)).toBe("5.50")
    expect(truth(1.2).toFixed(2)).toBe("0.95")
  })
})

describe("OverfitLab: verdicts, goals, notes", () => {
  it("names the twelve-point fits as the text does: 0–2 underfit, 3–6 fine, 7–10 overfit, 11 memorized", () => {
    const v = DEGREES.map((d) => verdict(d, BASE_N))
    expect(v.slice(0, 3)).toEqual(["underfit", "underfit", "underfit"])
    expect(v.slice(3, 7)).toEqual(["fine", "fine", "fine", "fine"])
    expect(v.slice(7, 11)).toEqual(["overfit", "overfit", "overfit", "overfit"])
    expect(v[11]).toBe("memorized")
    expect(bestFit(BASE_N).degree).toBe(3)
  })

  it("the goals: 0.13 for both bars; degrees 3, 4, 5 pass the second; the third needs 60 points or more", () => {
    expect(fBar(GOALS.good.bar)).toBe("0.13")
    expect(GOALS.more.bar).toBe(GOALS.good.bar)
    expect(SWEEP.passing).toEqual([3, 4, 5])
    expect(MORE_NEEDS).toBe(60)
    for (const n of N_OPTIONS)
      for (const d of DEGREES) {
        const j = judge(d, n)
        expect(j.memorize).toBe(n === 12 && d === 11)
        expect(j.good).toBe(n === 12 && [3, 4, 5].includes(d))
        expect(j.more).toBe(d === 11 && n >= 60)
      }
    // none is met where the experiment starts (1st degree, 12 points)
    expect(Object.values(judge(1, 12)).some(Boolean)).toBe(false)
  })

  it("every note reads as words: no NaN, no undefined, everywhere the sliders go", () => {
    for (const n of N_OPTIONS)
      for (const d of DEGREES) {
        const t = note(d, n).text
        expect(t).not.toMatch(/NaN|undefined|Infinity/)
      }
    expect(note(11, 12).text).toContain("8.83")
    expect(note(11, 12).text).toContain("85 倍")
    expect(note(1, 12).text).toContain("欠拟合")
    expect(note(8, 12).text).toContain("过拟合")
  })

  it("renders with the first goal's numbers and the line's losses", () => {
    render(<OverfitLab />)
    expect(screen.getByText("背下来，还是学会了")).toBeTruthy()
    expect(screen.getAllByText("0.426").length).toBeGreaterThan(0)
    expect(screen.getAllByText("0.275").length).toBeGreaterThan(0)
    expect(screen.getByText(/让新数据上的损失低于 0\.13/)).toBeTruthy()
    cleanup()
  })
})

describe("gradient descent on the 11th degree", () => {
  it("uses a learning rate under the limit 2/λmax", () => {
    expect(GD.lr).toBeLessThan(GD_CURVATURE.threshold)
    expect(GD_CURVATURE.max.toFixed(2)).toBe("2.02")
    expect(GD_CURVATURE.min.toPrecision(2)).toBe("0.0000084")
    expect(overfitValue("slowSteps")).toBe("24 万")
  })

  it("the closed form is gradient descent: the same coefficients as stepping one by one", () => {
    for (const t of [0, 1, 8, 100, 2000]) {
      const a = gdCoef(t)
      const b = gdIterate(t)
      a.forEach((v, k) => expect(Math.abs(v - b[k])).toBeLessThan(1e-9 * Math.max(1, Math.abs(b[k]))))
    }
  })

  it("and the engine's step (Linear, mse, backward, sgdStep) takes the same steps", () => {
    const X = tensor(base.x.flatMap((x) => basisRow(x, GD.degree)), [BASE_N, GD.degree + 1])
    const model = new Linear(GD.degree + 1, 1, rng(0), { bias: false })
    model.W.data.fill(0)
    for (let t = 0; t < 8; t++) {
      model.W.zeroGrad()
      const loss = mse(model.forward(X), base.y)
      loss.backward()
      sgdStep(model.W.data, model.W.grad!, GD.lr)
    }
    const c = gdCoef(8)
    c.forEach((v, k) => expect(model.W.data[k]).toBeCloseTo(v, 4))
  })

  it("the training loss falls every step; the new-data loss is lowest at step 8 (0.091) and is 8.69 at a million steps", () => {
    for (let t = 1; t <= 3000; t++) expect(gdAt(t).train).toBeLessThan(gdAt(t - 1).train)
    for (let i = 1; i < GD_CURVE.length; i++) expect(GD_CURVE[i].train).toBeLessThan(GD_CURVE[i - 1].train)
    expect(GD_MARKS.best.steps).toBe(8)
    expect(fLoss(GD_MARKS.best.test)).toBe("0.091")
    expect(fLoss(GD_MARKS.best.train)).toBe("0.057")
    // the lowest over the whole run, not only the first 2000 steps
    for (const p of GD_CURVE) expect(p.test).toBeGreaterThanOrEqual(GD_MARKS.best.test)
    expect(GD.maxSteps).toBe(1_000_000)
    expect(fSteps(GD.maxSteps)).toBe("100 万")
    expect(fLoss(GD_MARKS.end.test)).toBe("8.69")
    expect(GD_MARKS.end.train).toBeLessThan(1e-6)
  })

  it("heads for the curve through all twelve points: closer at a million steps than at a thousand", () => {
    const gap = (t: number) => {
      const c = gdCoef(t)
      let m = 0
      for (let x = 0; x <= 1; x += 0.002) m = Math.max(m, Math.abs(evalPoly(c, x) - evalPoly(SWEEP.memorized.coef, x)))
      return m
    }
    expect(gap(1_000_000)).toBeLessThan(gap(1000) / 20)
  })

  it("the slider covers 0 to a million steps, every position a finite number", () => {
    expect(GD_STEPS[0]).toBe(0)
    expect(GD_STEPS[GD_STEPS.length - 1]).toBe(GD.maxSteps)
    expect(GD_STEPS).toContain(8)
    for (const p of GD_CURVE) expect(Number.isFinite(p.train) && Number.isFinite(p.test)).toBe(true)
    for (const s of GD_STEPS) expect(trainNote(s).text).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("renders at step 0", () => {
    render(<TrainLongerLab />)
    expect(screen.getByText("练得越久越好吗")).toBeTruthy()
    expect(screen.getByText(/还没开始/)).toBeTruthy()
    cleanup()
  })
})

describe("formatting", () => {
  it("losses read the same everywhere", () => {
    expect(fLoss(0)).toBe("0")
    expect(fLoss(5e-5)).toBe("不到 0.0001")
    expect(fLoss(0.000334)).toBe("0.00033")
    expect(fLoss(0.1044)).toBe("0.104")
    expect(fLoss(8.8314)).toBe("8.83")
    expect(fLoss(NaN)).toBe("—")
    expect(mseOf([0], [0, 1], [1, 1])).toBe(1)
  })
})

describe("review fixes: what the readings say at every training-set size", async () => {
  const { verdict } = await import("./OverfitLab")
  const { curveExits } = await import("./overfit-plots")
  const { fExact } = await import("./overfit-format")
  const { overfitValue } = await import("./OverfitNumbers")

  it("a flat line is underfit at every size, even where its two losses are close (24 points: 0.592 vs 0.667)", () => {
    for (const n of N_OPTIONS) expect(verdict(0, n)).toBe("underfit")
    expect(overfitValue("flatTrain")).toBe("0.592")
    expect(overfitValue("flatTest")).toBe("0.667")
    expect(fitOf(0, 24).test / fitOf(0, 24).train).toBeLessThan(1.2)
  })

  it("the 11th degree on twelve points leaves the frame at both ends, and the readout counts exact steps", () => {
    const exits = curveExits(SWEEP.memorized.coef)
    expect(exits.some((e) => !e.up && e.x < 0.1)).toBe(true)
    expect(exits.some((e) => e.up && e.x > 0.9)).toBe(true)
    expect(curveExits(fitOf(1, BASE_N).coef)).toEqual([])
    expect(fExact(6973)).toBe("6973")
    expect(fExact(1_000_000)).toBe("1,000,000")
  })
})
