/**
 * math/chain-rule: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (chain.ts); the three independent ways to a slope (chain rule, nudging, along a direction) held to
 * one another on the whole grid; and both experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { extractRegion, renderMarkedTex } from "@/lab"
import chainSource from "./chain.ts?raw"
import { ChainStepThrough, STEPS, compute, formula, texts } from "./ChainStepThrough"
import { chainValue, TO_BOTTOM_DEG } from "./ChainNumbers"
import { DirectionLab, note, offGradient } from "./DirectionLab"
import {
  BIAS,
  KNOB_RANGE,
  KNOB_STEP,
  LEVELS,
  LONG,
  NUDGE,
  PREDICT_TO,
  QUIZ_CHAIN,
  START,
  W_S,
  W_T,
  chainSlope,
  contour,
  directional,
  eqSign,
  exactSign,
  fixedN,
  gradient,
  layers,
  measuredSlope,
  nudge,
  num,
  partials,
  sliceAt,
  snapKnob,
  valueAt,
} from "./chain"

afterEach(cleanup)

/** Every point of the experiments' grid. */
const GRID: [number, number][] = (() => {
  const out: [number, number][] = []
  for (let a = -KNOB_RANGE; a <= KNOB_RANGE + 1e-9; a += KNOB_STEP) for (let b = -KNOB_RANGE; b <= KNOB_RANGE + 1e-9; b += KNOB_STEP) out.push([a, b])
  return out
})()

/** A centred difference with a tiny step: the slope with no layers and no slopes in it. */
const numeric = (fn: (x: number) => number, x: number, h = 1e-6) => (fn(x + h) - fn(x - h)) / (2 * h)

describe("the function and its three layers", () => {
  it("is √(1 + 甲² + 2乙²), layer by layer, on the whole grid", () => {
    expect([BIAS, W_S, W_T]).toEqual([1, 1, 2])
    for (const [a, b] of GRID) {
      const L = layers(a, b)
      expect(L.s).toBeCloseTo(a * a, 12)
      expect(L.t).toBeCloseTo(b * b, 12)
      expect(L.q).toBeCloseTo(1 + a * a + 2 * b * b, 12)
      expect(L.f).toBeCloseTo(Math.sqrt(1 + a * a + 2 * b * b), 12)
      expect(L.f).toBeGreaterThanOrEqual(1)
    }
  })

  it("at (1, 1): s = t = 1, q = 4, f = 2", () => {
    expect(START).toEqual({ 甲: 1, 乙: 1 })
    expect(layers(1, 1)).toEqual({ s: 1, t: 1, q: 4, f: 2 })
    expect(chainValue("q")).toBe("4")
    expect(chainValue("f")).toBe("2")
  })

  it("the bottom is (0, 0), f = 1, and every contour level drawn is above it; f = 2 goes through (1, 1)", () => {
    expect(valueAt(0, 0)).toBe(1)
    for (const [a, b] of GRID) expect(valueAt(a, b)).toBeGreaterThanOrEqual(1)
    expect(LEVELS).toContain(2)
    for (const L of LEVELS) {
      const pts = contour(L)
      expect(pts.length).toBeGreaterThan(10)
      for (const [a, b] of pts) expect(valueAt(a, b)).toBeCloseTo(L, 9)
    }
    expect(contour(1)).toEqual([])
  })
})

describe("the chain rule: slopes at what each layer receives, multiplied along each knob's path", () => {
  it("at (1, 1) the layers' slopes are 2, 2, 1, 2, 0.25 and the partials 2 × 1 × 0.25 = 0.5 and 2 × 2 × 0.25 = 1", () => {
    const P = partials(1, 1)
    expect([P.平方甲, P.平方乙, P.加s, P.加t, P.开根号]).toEqual([2, 2, 1, 2, 0.25])
    expect(P.d甲).toBe(0.5)
    expect(P.d乙).toBe(1)
    const x = texts(compute(1, 1))
    expect([x.k甲, x.kS, x.kRoot, x.eq甲, x.d甲]).toEqual(["2", "1", "0.25", "=", "0.5"])
    expect([x.k乙, x.kT, x.kRoot, x.eq乙, x.d乙]).toEqual(["2", "2", "0.25", "=", "1"])
    expect(chainValue("d甲")).toBe("0.5")
    expect(chainValue("d乙")).toBe("1")
    expect(chainValue("grad")).toBe("(0.5, 1)")
  })

  it("agrees with the slope of each cut (only one knob moving), measured with no slopes at all, on the whole grid", () => {
    for (const [a, b] of GRID) {
      const P = partials(a, b)
      expect(P.d甲, `(${a}, ${b})`).toBeCloseTo(numeric((x) => valueAt(x, b), a), 7)
      expect(P.d乙, `(${a}, ${b})`).toBeCloseTo(numeric((y) => valueAt(a, y), b), 7)
      // and each layer's slope is the slope of that layer's own curve at what it receives
      expect(P.平方甲).toBeCloseTo(numeric((u) => u * u, a), 6)
      expect(P.开根号).toBeCloseTo(numeric(Math.sqrt, layers(a, b).q), 7)
    }
  })

  it("the slip — the root's slope at the knob's own value 1 instead of at q = 4 — doubles 甲's partial", () => {
    expect(chainValue("wrongRoot")).toBe("0.5")
    expect(chainValue("wrongD甲")).toBe("1")
    expect(Number(chainValue("wrongD甲")) / Number(chainValue("d甲"))).toBe(2)
  })

  it("the guess: with 甲 still 1, moving 乙 from 1 to 2 leaves the first two slopes and makes 甲's partial smaller", () => {
    expect(PREDICT_TO).toEqual({ 甲: 1, 乙: 2 })
    const before = partials(1, 1)
    const after = partials(PREDICT_TO.甲, PREDICT_TO.乙)
    expect(after.平方甲).toBe(before.平方甲)
    expect(after.加s).toBe(before.加s)
    expect(layers(1, 2).q).toBe(10)
    expect(after.开根号).toBeLessThan(before.开根号)
    expect(after.d甲).toBeLessThan(before.d甲)
    expect(after.d甲).toBeCloseTo(1 / Math.sqrt(10), 12)
    expect([chainValue("q2"), chainValue("kRoot2"), chainValue("d甲2")]).toEqual(["10", "0.158", "0.316"])
    // the guess is answerable inside the step-through: 乙 = 2 is on its grid
    expect(GRID.some(([a, b]) => a === 1 && b === 2)).toBe(true)
  })

  it("the long chains: 20 layers of 0.5 is under a millionth, of 2 over a million; the quiz's 10 of 0.5 is 1/1024", () => {
    expect(LONG).toEqual({ n: 20, small: 0.5, big: 2 })
    expect(chainSlope(LONG.small, LONG.n)).toBeLessThan(1e-6)
    expect(chainSlope(LONG.big, LONG.n)).toBeGreaterThan(1e6)
    expect(QUIZ_CHAIN).toEqual({ n: 10, k: 0.5 })
    expect(chainSlope(QUIZ_CHAIN.k, QUIZ_CHAIN.n)).toBe(1 / 1024)
    expect(chainValue("quizDenominator")).toBe("1024")
    expect(chainValue("quizProduct")).toBe("0.000977")
    // the quiz's wrong answers: adding gives 5, one layer gives 0.5
    expect(QUIZ_CHAIN.n * QUIZ_CHAIN.k).toBe(5)
  })

  it("the eq sign is honest: = when the shown factors multiply to the shown result, ≈ otherwise", () => {
    for (const [a, b] of GRID) {
      const P = partials(a, b)
      const sign = eqSign([P.平方甲, P.加s, P.开根号], P.d甲)
      const shown = Number(num(P.平方甲).replace("−", "-")) * Number(num(P.加s)) * Number(num(P.开根号).replace("−", "-"))
      expect(sign === "=", `(${a}, ${b})`).toBe(num(shown) === num(P.d甲))
    }
  })
})

describe("nudging: the check that uses no slopes", () => {
  it(`at (1, 1), nudging by ${NUDGE} gives 0.5002 and 1.0002, against 0.5 and 1`, () => {
    expect(NUDGE).toBe(0.001)
    const N = nudge(1, 1, NUDGE)
    expect(N.量甲).toBeCloseTo(0.5, 3)
    expect(N.量乙).toBeCloseTo(1, 3)
    expect(chainValue("量甲")).toBe("0.5002")
    expect(chainValue("量乙")).toBe("1.0002")
    const x = texts(compute(1, 1))
    expect([x.f0, x.f甲, x.量甲, x.量乙]).toEqual(["2.0000000000", "2.0005001875", "0.5002", "1.0002"])
  })

  it("the guess's numbers: at (1, 2) the nudge gives 0.3164 against 0.316; the roots are shown as ≈", () => {
    expect(chainValue("量甲2")).toBe("0.3164")
    expect(exactSign(Math.sqrt(10), "3.162")).toBe("≈")
    expect(exactSign(2, "2")).toBe("=")
    expect(texts(compute(1, 2)).eqRoot).toBe("≈")
    expect(texts(compute(1, 1)).eqRoot).toBe("=")
    // the screen's own numbers redo the shown quotient exactly, at every point of the grid
    for (const [a, b] of GRID) {
      const y = texts(compute(a, b))
      expect(fixedN((Number(y.f甲.replace("−", "-")) - Number(y.f0.replace("−", "-"))) / NUDGE, 4)).toBe(y.量甲)
      expect(fixedN((Number(y.f乙.replace("−", "-")) - Number(y.f0.replace("−", "-"))) / NUDGE, 4)).toBe(y.量乙)
    }
  })

  it("the shown gradient length is worked out from the shown partials; the gradient reads ≈ when a partial is rounded", () => {
    for (const [a, b] of GRID) {
      const y = texts(compute(a, b))
      const n = (v: string) => Number(v.replace("−", "-"))
      expect(y.gradLen).toBe(num(Math.hypot(n(y.d甲), n(y.d乙))))
    }
    expect(texts(compute(1, 1)).eqGrad).toBe("=")
    expect(texts(compute(1, 2)).eqGrad).toBe("≈")
  })

  it("is within 0.003 of the chain rule everywhere on the grid, and closer with a smaller nudge", () => {
    for (const [a, b] of GRID) {
      const P = partials(a, b)
      const N = nudge(a, b, NUDGE)
      expect(Math.abs(N.量甲 - P.d甲)).toBeLessThan(3e-3)
      expect(Math.abs(N.量乙 - P.d乙)).toBeLessThan(3e-3)
      const fine = nudge(a, b, 1e-5)
      expect(Math.abs(fine.量甲 - P.d甲)).toBeLessThanOrEqual(Math.abs(N.量甲 - P.d甲) + 1e-9)
    }
  })

  it("turning 甲 all the way from 1 to 2 adds √7 − 2 ≈ 0.646, not the tangent's 0.5", () => {
    expect(chainValue("farF")).toBe("√7")
    expect(chainValue("farActual")).toBe("0.646")
    expect(chainValue("farLinear")).toBe("0.5")
  })
})

describe("the gradient: the slope along any direction is its dot product with that direction", () => {
  it("the measured slope along a direction equals the gradient · the direction, on the grid, every 5°", () => {
    for (const [a, b] of GRID)
      for (let d = 0; d < 360; d += 5) expect(measuredSlope(a, b, d), `(${a}, ${b}) at ${d}°`).toBeCloseTo(directional(a, b, d), 6)
  })

  it("0° is 甲's partial and 90° is 乙's; a cut along a direction has that slope", () => {
    for (const [a, b] of GRID) {
      const P = partials(a, b)
      expect(directional(a, b, 0)).toBeCloseTo(P.d甲, 12)
      expect(directional(a, b, 90)).toBeCloseTo(P.d乙, 12)
      expect(numeric((s) => sliceAt(a, b, 37, s), 0)).toBeCloseTo(directional(a, b, 37), 6)
    }
  })

  it("is largest along the gradient (its length, 1.118 at 63° from (1, 1)), smallest against it, 0 square to it", () => {
    const g = gradient(1, 1)
    expect(chainValue("gradLen")).toBe("1.118")
    expect(chainValue("gradDeg")).toBe("63°")
    expect(chainValue("steepDown")).toBe("−1.118")
    let best = -Infinity
    let bestD = 0
    for (let d = 0; d < 360; d += 0.25) {
      const s = directional(1, 1, d)
      if (s > best) [best, bestD] = [s, d]
    }
    expect(best).toBeCloseTo(g.len, 5)
    expect(bestD).toBeCloseTo(g.deg!, 0)
    expect(directional(1, 1, g.deg! + 180)).toBeCloseTo(-g.len, 12)
    expect(directional(1, 1, g.deg! + 90)).toBeCloseTo(0, 12)
  })

  it("is square to the contour through the point everywhere on the grid", () => {
    for (const [a, b] of GRID) {
      if (a === 0 && b === 0) continue
      const [ga, gb] = gradient(a, b).v
      // the contour 甲² + 2乙² = c runs along (−2乙, 甲): perpendicular to its normal (甲, 2乙)
      expect(ga * (-2 * b) + gb * a).toBeCloseTo(0, 12)
    }
  })

  it("does not point at the bottom: from (1, 1), straight at it the slope is −1.061, against the gradient −1.118", () => {
    expect(TO_BOTTOM_DEG).toBeCloseTo(225, 12)
    expect(chainValue("toBottom")).toBe("−1.061")
    expect(directional(1, 1, TO_BOTTOM_DEG)).toBeGreaterThan(-gradient(1, 1).len)
  })

  it("at the bottom the gradient is zero and every direction is flat", () => {
    expect(gradient(0, 0).len).toBe(0)
    for (let d = 0; d < 360; d += 30) expect(Math.abs(directional(0, 0, d))).toBe(0)
    expect(offGradient(0, 0, 45)).toBeNull()
  })
})

describe("「往哪个方向最陡」", () => {
  it("its notes say what the numbers say", () => {
    expect(note(1, 1, 0).text).toContain("甲的偏导 0.5")
    expect(note(1, 1, 90).text).toContain("乙的偏导 1")
    expect(note(1, 1, 63).text).toContain("上坡斜率最陡")
    expect(note(1, 1, 63).text).toContain("1.118")
    expect(note(1, 1, 243).text).toContain("下坡斜率最陡")
    expect(note(1, 1, 153).text).toContain("等高线")
    expect(note(0, 0, 10).text).toContain("谷底")
    expect(note(1, 1, 30).text).toContain("差约 33.4°")
  })

  it("does not call a whole-degree direction exactly aligned or square when it is only the nearest one", () => {
    // from (1, 1) the gradient points at 63.43°: 63° is the nearest whole degree, 153° the nearest to square
    expect(note(1, 1, 63).text).toContain("最接近梯度的整度")
    expect(note(1, 1, 63).text).not.toContain("方向和梯度对齐")
    expect(note(1, 1, 153).text).toContain("最接近垂直的整度")
    expect(note(1, 1, 153).text).toContain("0.008")
    // from (2, 0) the gradient points along 甲 exactly, and 乙 = 0 is square to it exactly
    expect(note(2, 0, 0).text).toContain("方向和梯度对齐")
    expect(note(2, 0, 90).text).toContain("垂直")
    expect(note(2, 0, 90).text).not.toContain("最接近")
  })

  it("renders on every point of the grid and every direction without NaN", () => {
    const { container } = render(<DirectionLab />)
    const sliders = screen.getAllByRole("slider")
    expect(sliders.length).toBe(3)
    for (const v of [-KNOB_RANGE, 0, KNOB_RANGE]) {
      fireEvent.change(sliders[0], { target: { value: String(v) } })
      for (const w of [-KNOB_RANGE, 0, KNOB_RANGE]) {
        fireEvent.change(sliders[1], { target: { value: String(w) } })
        for (const d of [0, 90, 180, 359]) {
          fireEvent.change(sliders[2], { target: { value: String(d) } })
          expect(container.innerHTML, `(${v}, ${w}) ${d}°`).not.toMatch(/NaN|undefined|Infinity/)
        }
      }
    }
  })

  it("snaps the knobs to the grid", () => {
    expect(snapKnob(0.74)).toBe(0.5)
    expect(snapKnob(-9)).toBe(-2)
    expect(Object.is(snapKnob(-0.1), -0)).toBe(false)
  })
})

describe("「一层一层乘出偏导」", () => {
  it("has six steps, and every step's formula renders without a TeX error on the whole grid", () => {
    expect(STEPS.length).toBe(6)
    for (const [a, b] of GRID)
      for (let s = 0; s < STEPS.length; s++) {
        const html = renderMarkedTex(formula(s, compute(a, b)), true)
        expect(html, `step ${s} at (${a}, ${b})`).not.toContain("katex-error")
        expect(html).not.toMatch(/NaN|undefined|Infinity/)
      }
  })

  it("its code view cuts real regions of chain.ts, and the highlighted lines are the ones that compute", () => {
    const layersLines = extractRegion(chainSource, "chain-layers").lines
    expect(layersLines[1]).toContain("甲 ** 2")
    expect(layersLines[3]).toContain("1 + s + 2 * t")
    expect(layersLines[4]).toContain("Math.sqrt(q)")
    const p = extractRegion(chainSource, "chain-partials").lines
    expect(p[3]).toContain("平方甲 = 2 * 甲")
    expect(p[7]).toContain("开根号 = 1 / (2 * Math.sqrt(q))")
    expect(p[9]).toContain("d甲 = 平方甲 * 加s * 开根号")
    expect(p[10]).toContain("d乙 = 平方乙 * 加t * 开根号")
    const n = extractRegion(chainSource, "chain-nudge").lines
    expect(n[2]).toContain("layers(甲 + h, 乙)")
  })

  it("walks all six steps at every corner of the controls without NaN", () => {
    const { container } = render(<ChainStepThrough />)
    const sliders = screen.getAllByRole("slider")
    expect(sliders.length).toBe(2)
    const next = screen.getByRole("button", { name: /下一步/ })
    for (const v of [-KNOB_RANGE, 0, KNOB_RANGE]) {
      fireEvent.change(sliders[0], { target: { value: String(v) } })
      for (const w of [-KNOB_RANGE, 0, KNOB_RANGE]) {
        fireEvent.change(sliders[1], { target: { value: String(w) } })
        expect(container.innerHTML, `(${v}, ${w})`).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
    for (let s = 0; s < STEPS.length; s++) {
      expect(container.innerHTML, `step ${s}`).not.toMatch(/NaN|undefined|Infinity/)
      fireEvent.click(next)
    }
  })
})
