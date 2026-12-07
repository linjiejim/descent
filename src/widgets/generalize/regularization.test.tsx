/**
 * The maths behind generalize/regularization (src/widgets/generalize/regularization.ts and its two experiments):
 * the eigendecomposition is right, every fit, error, bias² and variance matches an independent numpy recomputation
 * (scripts/data/generalize/regularization_reference.py → .json: lstsq, pinv, quadrature, no eigendecomposition),
 * the test error formula matches integration, the bias–variance numbers match Monte Carlo, and every number the text
 * quotes is the one the experiments show. Facts: docs/facts/generalize/regularization.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { rng } from "@/engine"
import reference from "../../../scripts/data/generalize/regularization_reference.json"
import {
  DATA_SEEDS,
  DESIGN_SEEDS,
  LAMBDAS,
  NOISE,
  NOISE_VAR,
  P_MAX,
  P_STOPS,
  SIZES,
  TARGET_FEATURES,
  YOUR_DATA_SEED,
  buildDesignAt,
  designX,
  drawY,
  expectedAt,
  expectedCurve,
  feature,
  fitAt,
  getDesign,
  meanFit,
  predict,
  symEig,
  trueCurve,
  weightsOf,
  yourData,
} from "./regularization"
import { BiasVarianceLab, biasVarianceCurves, biasVarianceNote, bottomOfU } from "./BiasVarianceLab"
import { DoubleDescentLab, doubleDescentNote } from "./DoubleDescentLab"
import { BIG_LAMBDA, TAME_LAMBDA, regValue } from "./RegularizationNumbers"
import { fErr, fLambda, fNorm } from "./regularizationPlots"

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b))

describe("the eigendecomposition", () => {
  it("diagonalises random symmetric matrices, eigenvalues ascending, vectors orthonormal", () => {
    const r = rng(3)
    for (const n of [1, 2, 5, 20, 40]) {
      const a = new Float64Array(n * n)
      for (let i = 0; i < n; i++)
        for (let j = 0; j <= i; j++) {
          const v = r.normal()
          a[i * n + j] = v
          a[j * n + i] = v
        }
      const { values, vectors } = symEig(a, n)
      for (let i = 1; i < n; i++) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1])
      for (let i = 0; i < n; i++)
        for (let k = 0; k < n; k++) {
          // (A v_k)_i = λ_k v_ik
          let av = 0
          for (let j = 0; j < n; j++) av += a[i * n + j] * vectors[j * n + k]
          expect(Math.abs(av - values[k] * vectors[i * n + k])).toBeLessThan(1e-10)
          // v_i · v_k = δ
          let dot = 0
          for (let j = 0; j < n; j++) dot += vectors[j * n + i] * vectors[j * n + k]
          expect(Math.abs(dot - (i === k ? 1 : 0))).toBeLessThan(1e-12)
        }
    }
  })
})

describe("the data and the model", () => {
  it("draws the same points as the numpy reference (the engine's random numbers, ported)", () => {
    for (const n of SIZES) {
      const x = getDesign(n).x
      reference.x[String(n) as "20" | "40"].forEach((v, i) => expect(Math.abs(x[i] - v)).toBeLessThan(1e-12))
      reference.yours[String(n) as "20" | "40"].y.forEach((v, i) => expect(Math.abs(yourData(n)[i] - v)).toBeLessThan(1e-12))
    }
    expect(YOUR_DATA_SEED).toBe(DATA_SEEDS[0])
    expect(DATA_SEEDS).toHaveLength(20)
  })

  it("picked the design seeds the reference scan picks: the peak closest to the median of 60", () => {
    expect(DESIGN_SEEDS[20]).toBe(reference.scan["20"].chosen)
    expect(DESIGN_SEEDS[40]).toBe(reference.scan["40"].chosen)
    // and the TypeScript agrees on the chosen design's ratio (averaged test error at p = n over the bottom of the U)
    const d = getDesign(20)
    const under = Math.min(...P_STOPS.filter((p) => p < 20).map((p) => expectedAt(d, p, 0).test))
    expect(rel(expectedAt(d, 20, 0).test / under, reference.scan["20"].chosenRatio)).toBeLessThan(1e-6)
    // the spread the text quotes: hundreds of times between the 10th and 90th percentile; 59 of 60 peaks within 2
    const [q10, , q90] = reference.scan["20"].peakQuantiles
    expect(q90 / q10).toBeGreaterThan(300)
    expect(reference.scan["20"].topWithin2).toBe(59)
    expect(reference.scan["40"].topWithin2).toBe(60)
  })

  it("the hidden curve is the model's own waves, and needs 13 features", () => {
    expect(TARGET_FEATURES).toBe(13)
    // fitting the noiseless points with 13 features gives the hidden curve back
    const w = weightsOf(getDesign(20), meanFit(getDesign(20), 13, 0))
    for (const x of [-1, -0.3, 0, 0.42, 1]) expect(Math.abs(predict(w, x) - trueCurve(x))).toBeLessThan(1e-8)
  })

  it("every fit (train, test, sum of squared weights) matches the reference, for both sizes, every p and λ", () => {
    for (const n of SIZES) {
      const d = getDesign(n)
      const y = yourData(n)
      for (const r of reference.yours[String(n) as "20" | "40"].fits) {
        const f = fitAt(d, r.p, y, r.lambda)
        expect(rel(f.test, r.test), `n ${n} p ${r.p} λ ${r.lambda} test`).toBeLessThan(1e-6)
        expect(rel(f.norm2, r.norm2), `n ${n} p ${r.p} λ ${r.lambda} norm`).toBeLessThan(1e-6)
        if (r.train > 1e-12) expect(rel(f.train, r.train), `n ${n} p ${r.p} λ ${r.lambda} train`).toBeLessThan(1e-5)
        else expect(f.train).toBeLessThan(1e-12)
      }
    }
  })

  it("bias², variance and the averaged test error match the reference (smoother matrix and quadrature)", () => {
    const d = getDesign(20)
    for (const r of reference.expected20) {
      const e = expectedAt(d, r.p, r.lambda)
      expect(Math.abs(e.bias2 - r.bias2), `p ${r.p} λ ${r.lambda} bias²`).toBeLessThan(1e-8 + 1e-6 * r.bias2)
      expect(rel(e.variance, r.variance), `p ${r.p} λ ${r.lambda} variance`).toBeLessThan(1e-6)
      expect(rel(e.test, r.test), `p ${r.p} λ ${r.lambda} test`).toBeLessThan(1e-6)
      expect(Math.abs(e.test - (NOISE_VAR + e.bias2 + e.variance))).toBeLessThan(1e-12)
    }
    const d40 = getDesign(40)
    for (const r of reference.expected40) expect(rel(expectedAt(d40, r.p, 0).test, r.test)).toBeLessThan(1e-6)
  })

  it("the test error from the weights equals integrating (ŷ − y_true)² over [−1, 1], plus the noise", () => {
    const d = getDesign(20)
    const y = yourData(20)
    for (const [p, lambda] of [
      [3, 0],
      [8, 0],
      [20, 0],
      [60, 0.001],
    ] as const) {
      const f = fitAt(d, p, y, lambda)
      const c = weightsOf(d, f)
      // Simpson on 6000 panels
      const m = 6000
      let s = 0
      for (let i = 0; i <= m; i++) {
        const x = -1 + (2 * i) / m
        const w = i === 0 || i === m ? 1 : i % 2 ? 4 : 2
        s += w * (predict(c, x) - trueCurve(x)) ** 2
      }
      const integral = (s * (2 / m)) / 3 / 2
      expect(rel(f.test, NOISE_VAR + integral)).toBeLessThan(1e-6)
    }
  })

  it("bias² + variance is what many noise draws average to (Monte Carlo, 4000 draws)", () => {
    const d = getDesign(20)
    for (const p of [3, 8, 19]) {
      const e = expectedAt(d, p, 0)
      let s = 0
      const k = 4000
      for (let i = 0; i < k; i++) s += fitAt(d, p, drawY(d.x, 10_000 + i), 0).test
      expect(rel(s / k, e.test), `p ${p}`).toBeLessThan(0.05)
    }
  })
})

describe("what the lesson says the model does", () => {
  const d20 = getDesign(20)
  const y20 = yourData(20)

  it("passes through every training point from p = n on (λ = 0), and not before", () => {
    for (const n of SIZES) {
      const d = getDesign(n)
      const y = yourData(n)
      for (const p of P_STOPS) {
        const f = fitAt(d, p, y, 0)
        if (p >= n) expect(f.train, `n ${n} p ${p}`).toBeLessThan(1e-9)
        else expect(f.train, `n ${n} p ${p}`).toBeGreaterThan(1e-4)
      }
      // with regularisation it never quite does
      for (const lambda of LAMBDAS.filter((l) => l > 0)) expect(fitAt(d, 400, y, lambda).train).toBeGreaterThan(0)
    }
  })

  it("past the threshold, the smallest-weight fit's sum of squares and its total slope both fall as features are added", () => {
    const over = P_STOPS.filter((p) => p >= 20).map((p) => {
      const f = fitAt(d20, p, y20, 0)
      const c = weightsOf(d20, f)
      // ∫ŷ'² = π² Σ_{j≥1} c_j²: check it by finite differences too
      const m = 4000
      let slope = 0
      for (let i = 0; i < m; i++) {
        const x0 = -1 + (2 * i) / m
        const x1 = x0 + 2 / m
        slope += ((predict(c, x1) - predict(c, x0)) / (2 / m)) ** 2 * (2 / m)
      }
      const formula = Math.PI ** 2 * c.slice(1).reduce((s, v) => s + v * v, 0)
      expect(rel(slope, formula), `p ${p}`).toBeLessThan(0.01)
      return { p, norm2: f.norm2, slope: formula }
    })
    for (let i = 1; i < over.length; i++) {
      expect(over[i].norm2).toBeLessThan(over[i - 1].norm2)
      expect(over[i].slope).toBeLessThan(over[i - 1].slope)
    }
  })

  it("the smallest-weight fit is the one in the span of the data's rows: any other interpolant is longer", () => {
    // c† = Φᵀα, so for v with Φv = 0, c†·v = 0 and |c† + v|² = |c†|² + |v|²
    const p = 40
    const f = fitAt(d20, p, y20, 0)
    const c = weightsOf(d20, f)
    const l = d20.levels.get(p)!
    const r = rng(11)
    const v = Array.from({ length: p }, () => r.normal())
    const phiV = d20.x.map((_, i) => v.reduce((s, vj, j) => s + d20.phi[i * P_MAX + j] * vj, 0))
    // remove the row-space part: v − Φᵀ(ΦΦᵀ)⁻¹Φv
    const alpha = new Array(20).fill(0)
    for (let i = 0; i < 20; i++) {
      let z = 0
      for (let a = 0; a < 20; a++) z += l.U[a * 20 + i] * phiV[a]
      for (let a = 0; a < 20; a++) alpha[a] += (l.U[a * 20 + i] * z) / l.s[i]
    }
    const nullV = v.map((vj, j) => vj - alpha.reduce((s, al, a) => s + d20.phi[a * P_MAX + j] * al, 0))
    d20.x.forEach((_, i) => expect(Math.abs(nullV.reduce((s, vj, j) => s + d20.phi[i * P_MAX + j] * vj, 0))).toBeLessThan(1e-8))
    expect(Math.abs(c.reduce((s, cj, j) => s + cj * nullV[j], 0))).toBeLessThan(1e-8)
    const other = c.map((cj, j) => cj + nullV[j])
    expect(other.reduce((s, v2) => s + v2 * v2, 0)).toBeGreaterThan(f.norm2)
  })

  it("gradient descent from zero heads for the smallest-weight fit (fewer features, so it converges in a test)", () => {
    // at p = 30 the data's rows are well enough conditioned for plain gradient descent to get there
    const p = 30
    const target = weightsOf(d20, fitAt(d20, p, y20, 0))
    const l = d20.levels.get(p)!
    const lr = 0.9 / ((2 / 20) * l.s[19])
    const c = new Float64Array(p)
    for (let step = 0; step < 200_000; step++) {
      const res = d20.x.map((_, i) => c.reduce((s, cj, j) => s + d20.phi[i * P_MAX + j] * cj, 0) - y20[i])
      for (let j = 0; j < p; j++) {
        let g = 0
        for (let i = 0; i < 20; i++) g += d20.phi[i * P_MAX + j] * res[i]
        c[j] -= lr * (2 / 20) * g
      }
      if (step % 5000 === 0 && c.every((cj, j) => Math.abs(cj - target[j]) < 1e-6)) break
    }
    c.forEach((cj, j) => expect(Math.abs(cj - target[j])).toBeLessThan(1e-5))
  }, 60_000)

  it("bias falls to zero and variance rises at every step from 1 to 20 features (averaged, λ = 0)", () => {
    const e = P_STOPS.filter((p) => p <= 20).map((p) => expectedAt(d20, p, 0))
    for (let i = 1; i < e.length; i++) {
      expect(e[i].variance).toBeGreaterThan(e[i - 1].variance)
      // bias² only wobbles by less than 0.0005 on its way down
      expect(e[i].bias2 - e[i - 1].bias2).toBeLessThan(0.0005)
    }
    e.filter((x) => x.p >= TARGET_FEATURES).forEach((x) => expect(x.bias2).toBeLessThan(1e-9))
    expect(e[0].bias2).toBeGreaterThan(0.5)
  })

  it("the averaged test error is a U below 20 features, peaks at 20, and comes down again", () => {
    const cs = biasVarianceCurves()
    const best = bottomOfU()
    expect(best.p).toBe(8)
    expect(best.p).toBeLessThan(TARGET_FEATURES)
    expect(cs[0].test).toBeGreaterThan(best.test)
    const peak = cs.reduce((a, b) => (b.test > a.test ? b : a))
    expect(peak.p).toBe(20)
    const far = cs[cs.length - 1]
    expect(far.p).toBe(400)
    expect(far.test).toBeLessThan(peak.test / 50)
    // not below the bottom of the U without regularisation, in this experiment
    expect(far.test).toBeGreaterThan(best.test)
    // with the text's regularisation the peak is gone
    const tamed = expectedCurve(d20, TAME_LAMBDA)
    expect(Math.max(...tamed.map((e) => e.test))).toBeLessThan(cs[0].test)
    expect(tamed.find((e) => e.p === 20)!.test).toBeLessThan(0.15)
  })

  it("your batch's test error is highest exactly where features equal points, for 20 and for 40 points", () => {
    for (const n of SIZES) {
      const d = getDesign(n)
      const y = yourData(n)
      const top = P_STOPS.map((p) => ({ p, t: fitAt(d, p, y, 0).test })).reduce((a, b) => (b.t > a.t ? b : a))
      expect(top.p).toBe(n)
    }
  })

  it("at 19 features, a stronger coefficient means less variance and more bias (λ along the slider)", () => {
    const e = LAMBDAS.map((l) => expectedAt(d20, 19, l))
    for (let i = 1; i < e.length; i++) {
      expect(e[i].variance).toBeLessThan(e[i - 1].variance)
      expect(e[i].bias2).toBeGreaterThanOrEqual(e[i - 1].bias2 - 1e-12)
    }
  })

  it("the second prediction: at 40 features, 40 points are far worse than 20; away from the peak more data helps", () => {
    const d40 = getDesign(40)
    const y40 = yourData(40)
    expect(fitAt(d40, 40, y40, 0).test).toBeGreaterThan(50 * fitAt(d20, 40, y20, 0).test)
    expect(expectedAt(d40, 40, 0).test).toBeGreaterThan(20 * expectedAt(d20, 40, 0).test)
    expect(fitAt(d40, 8, y40, 0).test).toBeLessThan(fitAt(d20, 8, y20, 0).test)
  })
})

describe("the numbers the text quotes", () => {
  const d20 = getDesign(20)
  const y20 = yourData(20)
  it("are the experiments' numbers, formatted the way the readouts format them", () => {
    expect(regValue("noiseVar")).toBe(fErr(NOISE * NOISE))
    expect(regValue("noiseVar")).toBe("0.090")
    expect(regValue("bestP")).toBe("8")
    expect(regValue("bestTest")).toBe(fErr(expectedAt(d20, 8, 0).test))
    expect(regValue("bestTest")).toBe("0.132")
    expect(regValue("bestBias")).toBe("0.002")
    expect(regValue("bestVar")).toBe("0.040")
    expect(regValue("truthFeatures")).toBe("13")
    expect(regValue("truthTest")).toBe("0.171")
    expect(regValue("truthBias")).toBe("0")
    expect(regValue("truthVar")).toBe("0.081")
    expect(regValue("smallBias")).toBe("0.135")
    expect(regValue("smallVar")).toBe("0.014")
    expect(regValue("peakAvg")).toBe("9.974")
    expect(regValue("farAvg")).toBe("0.155")
    expect(regValue("yourPeak")).toBe(fErr(fitAt(d20, 20, y20, 0).test))
    expect(regValue("yourPeak")).toBe("7.357")
    expect(regValue("yourPeakNorm")).toBe("385")
    expect(regValue("yourFar")).toBe("0.219")
    expect(regValue("yourFarNorm")).toBe("14.5")
    expect(regValue("at40n20")).toBe("0.716")
    expect(regValue("at40n40")).toBe("55.6")
    expect(regValue("at8n20")).toBe("0.200")
    expect(regValue("at8n40")).toBe("0.140")
    expect(regValue("tameLambda")).toBe(fLambda(TAME_LAMBDA))
    expect(LAMBDAS).toContain(TAME_LAMBDA)
    expect(LAMBDAS).toContain(BIG_LAMBDA)
    expect(regValue("yourPeakTamed")).toBe("0.196")
    expect(regValue("yourPeakTamedTrain")).toBe("0.025")
    expect(regValue("yourPeakTamedNorm")).toBe(fNorm(fitAt(d20, 20, y20, TAME_LAMBDA).norm2))
    expect(regValue("yourPeakBig")).toBe("0.359")
    expect(regValue("yourPeakBigTrain")).toBe("0.435")
    expect(regValue("peakAvgTamed")).toBe("0.135")
    // the quiz's claim: the strong coefficient is worse at the peak than the tame one, on both errors
    expect(fitAt(d20, 20, y20, BIG_LAMBDA).test).toBeGreaterThan(fitAt(d20, 20, y20, TAME_LAMBDA).test)
    expect(fitAt(d20, 20, y20, BIG_LAMBDA).train).toBeGreaterThan(fitAt(d20, 20, y20, TAME_LAMBDA).train)
  })
})

describe("the experiments", () => {
  it("say something sensible at every feature count, coefficient and size", () => {
    for (const p of P_STOPS) {
      const note = biasVarianceNote(p)
      expect(note.text).not.toMatch(/NaN|undefined|Infinity/)
      for (const n of SIZES)
        for (const l of LAMBDAS) {
          const dd = doubleDescentNote(n, p, l)
          expect(dd.text, `n ${n} p ${p} λ ${l}`).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
    expect(biasVarianceNote(20).tone).toBe("bad")
    expect(biasVarianceNote(8).tone).toBe("good")
    expect(biasVarianceNote(3).tone).toBe("warn")
    expect(doubleDescentNote(20, 20, 0).tone).toBe("bad")
    expect(doubleDescentNote(40, 40, 0).text).toContain("55.6")
  })

  it("render, with their sources and readouts", () => {
    render(<BiasVarianceLab />)
    expect(screen.getByText("同一个模型，换二十批数据")).toBeTruthy()
    cleanup()
    render(<DoubleDescentLab />)
    expect(screen.getByText("把模型一直加大")).toBeTruthy()
    cleanup()
  })

  it("keep the training x fixed across the twenty draws, as the Source says", () => {
    const x = designX(20, DESIGN_SEEDS[20])
    expect(x).toEqual(getDesign(20).x)
    // a design at another seed is a different set of points, and builds the same way
    expect(buildDesignAt(20, 2000, [20]).x).not.toEqual(x)
    expect(feature(0, 0.3)).toBe(1)
    expect(feature(1, 0.5)).toBeCloseTo(1, 12)
    expect(feature(4, 0.25)).toBeCloseTo(Math.cos(2 * Math.PI * 0.25) / 2, 12)
  })
})
