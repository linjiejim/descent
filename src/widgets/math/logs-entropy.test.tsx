/**
 * math/logs-entropy: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (entropy.ts); the facts the lesson states, checked numerically (cross-entropy never below entropy,
 * a guess of 1/n everywhere scores log₂ n, bits add when probabilities multiply); and the experiments pushed to every
 * corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { crossEntropy as engineCrossEntropy, noGrad, rng, tensor } from "@/engine"
import { BitsLab, LAB_TITLE as BITS_TITLE, addition, note as bitsNote } from "./BitsLab"
import { entValue } from "./EntropyNumbers"
import { ForecastLab, GOAL_TEXT, LAB_TITLE as FORECAST_TITLE, Y_MAX, note as forecastNote, workings } from "./ForecastLab"
import {
  BITS_PER_NAT,
  COINS,
  DAYS,
  FLOOR,
  FORECASTS,
  GOALS,
  HUNDRED,
  P1_START,
  P2_START,
  P_RANGE,
  RECORD,
  RECORD_DAYS,
  RECORD_SHARE,
  RULER_BITS,
  SKY,
  UNIFORM_SCORE,
  WEIGHTS_START,
  WEIGHT_RANGE,
  bits,
  both,
  crossEntropy,
  dayBits,
  entropy,
  fBits,
  fBits2,
  fP,
  fPct,
  gap,
  judge,
  nats,
  normalize,
  recordScore,
  rulerSpan,
  snapHalving,
  uniform,
  zerosAfterPoint,
} from "./entropy"

afterEach(cleanup)

/** Every forecast the experiment can be set to: three weights, 0 to 20 each, not all 0. */
const ALL_WEIGHTS: number[][] = (() => {
  const out: number[][] = []
  for (let a = WEIGHT_RANGE.min; a <= WEIGHT_RANGE.max; a++)
    for (let b = WEIGHT_RANGE.min; b <= WEIGHT_RANGE.max; b++) for (let c = WEIGHT_RANGE.min; c <= WEIGHT_RANGE.max; c++) if (a + b + c > 0) out.push([a, b, c])
  return out
})()

/** A random distribution over n outcomes (seeded). */
const randomDist = (r: ReturnType<typeof rng>, n: number) => normalize(Array.from({ length: n }, () => r.uniform(0, 1)))!

describe("information: halvings, in bits", () => {
  it("1, 1/2, 1/4, 1/8 are 0, 1, 2, 3 bits; a sure thing is 0; probability 0 is infinite", () => {
    expect(bits(1)).toBe(0)
    expect(Object.is(bits(1), -0)).toBe(false)
    expect(COINS.map((c) => c.p)).toEqual([0.5, 0.25, 0.125])
    expect(COINS.map((c) => c.bits)).toEqual([1, 2, 3])
    expect(bits(0)).toBe(Infinity)
    // rarer is more: strictly decreasing in p
    for (let p = 0.01; p < 1; p += 0.01) expect(bits(p)).toBeGreaterThan(bits(p + 0.01))
  })

  it("90% sun is 0.15 bits when it comes, 10% rain 3.32 (the film's numbers, two decimals)", () => {
    expect(fBits2(bits(SKY[0]))).toBe("0.15")
    expect(fBits2(bits(SKY[1]))).toBe("3.32")
    expect(fBits(bits(SKY[0]))).toBe("0.152")
    expect(entValue("skySunBits")).toBe("0.152")
  })

  it("a hundred heads: 30 zeros after the decimal point, and exactly 100 bits", () => {
    expect(HUNDRED.p).toBeCloseTo(7.888609052210118e-31, 40)
    expect(zerosAfterPoint(HUNDRED.p)).toBe(30)
    expect(HUNDRED.bits).toBe(100)
    expect(zerosAfterPoint(0.000789)).toBe(3)
    expect(zerosAfterPoint(0.5)).toBe(0)
  })

  it("independent things: the probabilities multiply, the bits add (over the experiment's whole sliders)", () => {
    const r = rng(20261208)
    for (let i = 0; i < 500; i++) {
      const p1 = P_RANGE.min * (P_RANGE.max / P_RANGE.min) ** r.next()
      const p2 = P_RANGE.min * (P_RANGE.max / P_RANGE.min) ** r.next()
      const b = both(p1, p2)
      expect(b.bits).toBeCloseTo(bits(p1) + bits(p2), 9)
      expect(b.bits).toBeLessThanOrEqual(RULER_BITS + 1e-9)
    }
    expect(both(P1_START, P2_START)).toEqual({ p: 0.125, bits: 3, sum: 3 })
  })

  it("a thousandth is about 10 bits (the guess), and 1/1000 is on the guess's slider", () => {
    expect(bits(1 / 1000)).toBeCloseTo(9.966, 3)
    expect(entValue("thousand")).toBe("9.966")
    expect(entValue("thousandRound")).toBe("10")
    expect(bits(1 / 1000)).toBeGreaterThan(1)
    expect(bits(1 / 1000)).toBeLessThan(1000)
  })

  it("bits and nats: one nat is 1/ln 2 ≈ 1.443 bits", () => {
    expect(BITS_PER_NAT).toBeCloseTo(1.4427, 4)
    expect(entValue("natBits")).toBe("1.443")
    for (const p of [0.9, 0.5, 0.1, 1 / 1000]) expect(bits(p)).toBeCloseTo(nats(p) * BITS_PER_NAT, 12)
  })
})

describe("entropy: the average", () => {
  it("90/10 is 0.9 × 0.15 + 0.1 × 3.32 ≈ 0.47 bits, rounded inputs or not", () => {
    expect(entropy(SKY)).toBeCloseTo(0.469, 3)
    expect(fBits2(entropy(SKY))).toBe("0.47")
    expect(fBits2(0.9 * Number(fBits2(bits(0.9))) + 0.1 * Number(fBits2(bits(0.1))))).toBe("0.47")
  })

  it("a fair coin is 1 bit, four alike 2, a sure thing 0", () => {
    expect(entropy([0.5, 0.5])).toBe(1)
    expect(entropy(uniform(4))).toBe(2)
    expect(entropy([1, 0])).toBe(0)
    expect(entropy([1])).toBe(0)
  })

  it("is largest when the outcomes are alike, log₂ n, and 0 only when one is sure", () => {
    const r = rng(7)
    for (const n of [2, 3, 4, 8]) {
      for (let i = 0; i < 200; i++) {
        const p = randomDist(r, n)
        expect(entropy(p)).toBeLessThanOrEqual(Math.log2(n) + 1e-12)
        expect(entropy(p)).toBeGreaterThan(0)
      }
      expect(entropy(uniform(n))).toBeCloseTo(Math.log2(n), 12)
    }
  })
})

describe("cross-entropy: scoring a guess", () => {
  it("never goes below the entropy, and touches it only when the guess is the truth (Gibbs)", () => {
    const r = rng(11)
    for (let i = 0; i < 400; i++) {
      const n = 2 + r.int(4)
      const p = randomDist(r, n)
      const q = randomDist(r, n)
      expect(gap(p, q)).toBeGreaterThanOrEqual(-1e-12)
      expect(gap(p, p)).toBe(0)
    }
  })

  it("a guess of 1/n everywhere scores log₂ n, whatever happened", () => {
    const r = rng(3)
    for (let i = 0; i < 200; i++) {
      const n = 2 + r.int(6)
      expect(crossEntropy(randomDist(r, n), uniform(n))).toBeCloseTo(Math.log2(n), 12)
    }
  })

  it("an outcome that happened, given 0, makes it infinite; one that never happens counts nothing", () => {
    expect(crossEntropy([0.5, 0.5], [1, 0])).toBe(Infinity)
    expect(crossEntropy([1, 0], [1, 0])).toBe(0)
    expect(crossEntropy([0.6, 0.4, 0], [0.6, 0.4, 0])).toBeCloseTo(entropy([0.6, 0.4]), 12)
  })
})

describe("the record and the forecasts the text and the film name", () => {
  it("20 days: 12 sunny, 5 cloudy, 3 rainy, laid out in that order", () => {
    expect(RECORD).toEqual({ sun: 12, cloud: 5, rain: 3 })
    expect(RECORD_DAYS).toBe(20)
    expect(DAYS).toHaveLength(20)
    expect(DAYS.filter((d) => d === 0)).toHaveLength(12)
    expect(RECORD_SHARE).toEqual([0.6, 0.25, 0.15])
    expect([entValue("sunShare"), entValue("cloudShare"), entValue("rainShare")]).toEqual(["60%", "25%", "15%"])
  })

  it("the page's score (each day, then the average) is Σ shares × bits, on every forecast the sliders reach", () => {
    for (const w of ALL_WEIGHTS) {
      const q = normalize(w)!
      const a = recordScore(q)
      const b = crossEntropy(RECORD_SHARE, q)
      if (a === Infinity) expect(b).toBe(Infinity)
      else expect(a).toBeCloseTo(b, 12)
    }
  })

  it("the floor is 1.353 bits, reached only at 12 : 5 : 3; nothing the sliders reach goes below it", () => {
    expect(FLOOR).toBeCloseTo(1.3527, 4)
    expect(entValue("floor")).toBe("1.353")
    expect(fBits2(FLOOR)).toBe("1.35")
    for (const w of ALL_WEIGHTS) {
      const s = recordScore(normalize(w)!)
      expect(s).toBeGreaterThanOrEqual(FLOOR - 1e-12)
      const proportional = w[0] * 5 === w[1] * 12 && w[0] * 3 === w[2] * 12
      if (!proportional) expect(s - FLOOR).toBeGreaterThan(1e-6)
      else expect(s - FLOOR).toBeLessThan(1e-12)
    }
    expect(recordScore(RECORD_SHARE)).toBeCloseTo(FLOOR, 12)
  })

  it("the film's forecaster (1/4, 1/2, 1/4): 2, 1, 2 bits a day, (12 × 2 + 5 × 1 + 3 × 2) ÷ 20 = 1.75", () => {
    const days = dayBits(FORECASTS.film)
    expect(days.slice(0, 12).every((b) => b === 2)).toBe(true)
    expect(days.slice(12, 17).every((b) => b === 1)).toBe(true)
    expect(days.slice(17).every((b) => b === 2)).toBe(true)
    expect(recordScore(FORECASTS.film)).toBeCloseTo(1.75, 12)
    expect(fBits2(recordScore(FORECASTS.film))).toBe("1.75")
    expect(entValue("filmScore")).toBe("1.750")
    expect(recordScore(FORECASTS.noRain)).toBe(Infinity)
  })

  it("the prediction: 乙 (90%, 5%, 5%) scores 1.820, worse than 丙's third each, 1.585", () => {
    expect(UNIFORM_SCORE).toBeCloseTo(Math.log2(3), 12)
    expect(entValue("uniform")).toBe("1.585")
    expect(entValue("sureSunBits")).toBe("0.152")
    expect(entValue("sureOtherBits")).toBe("4.322")
    expect(entValue("sureOtherDays")).toBe("8")
    expect(entValue("sureScore")).toBe("1.820")
    expect(recordScore(FORECASTS.sure)).toBeGreaterThan(UNIFORM_SCORE)
    // the sum the explanation implies, from its rounded figures, gives the same three decimals
    expect(fBits((12 * Number(entValue("sureSunBits")) + 8 * Number(entValue("sureOtherBits"))) / 20)).toBe("1.820")
    // 乙 is 18 : 1 : 1 on the sliders
    expect(normalize([18, 1, 1])).toEqual([0.9, 0.05, 0.05])
  })
})

describe("the course engine's loss is the same number, in nats", () => {
  it("scoring the 20 days with the engine's crossEntropy (logits = ln q) gives the lesson's cross-entropy × ln 2", () => {
    for (const q of [FORECASTS.film, RECORD_SHARE, FORECASTS.sure, uniform(3)]) {
      const logits = tensor(DAYS.flatMap(() => q.map((x) => Math.log(x))), [DAYS.length, 3])
      const loss = noGrad(() => engineCrossEntropy(logits, DAYS)).data[0]
      expect(loss).toBeCloseTo(recordScore(q) * Math.LN2, 5)
      expect(loss * BITS_PER_NAT).toBeCloseTo(recordScore(q), 5)
    }
  })
})

describe("the challenge's goals", () => {
  it("open at a third each, none met", () => {
    const j = judge([...WEIGHTS_START])
    expect(j.q).toEqual(uniform(3))
    expect(j.score).toBeCloseTo(UNIFORM_SCORE, 12)
    expect([j.beat, j.near, j.sure]).toEqual([false, false, false])
  })

  it("goal 2's bar sits just above the floor, and the record's own counts clear every goal but the third", () => {
    expect(GOALS.near).toBeGreaterThan(FLOOR)
    expect(GOALS.near).toBeLessThan(FLOOR + 0.01)
    expect(entValue("near")).toBe("1.36")
    const j = judge([12, 5, 3])
    expect([j.beat, j.near, j.sure]).toEqual([true, true, false])
  })

  it("goal 3: surer of sun than 60%, nothing at 0, and worse than a third each; 18 : 1 : 1 does it", () => {
    expect(judge([18, 1, 1]).sure).toBe(true)
    expect(judge([18, 1, 1]).beat).toBe(false)
    // rain at 0 is infinite, but goal 3 asks for something left for each
    expect(judge([18, 2, 0]).sure).toBe(false)
    // too much rain is not "too sure of sun"
    expect(judge([5, 1, 4]).score).toBeGreaterThan(UNIFORM_SCORE)
    expect(judge([5, 1, 4]).sure).toBe(false)
    // and some forecasts sure of sun are not punished enough to fail goal 1
    expect(judge([14, 4, 2]).sure).toBe(false)
    expect(ALL_WEIGHTS.filter((w) => judge(w).sure).length).toBeGreaterThan(10)
  })

  it("every goal can be met, and goal 3 never alongside goal 1", () => {
    expect(ALL_WEIGHTS.some((w) => judge(w).near)).toBe(true)
    for (const w of ALL_WEIGHTS) {
      const j = judge(w)
      expect(j.sure && j.beat).toBe(false)
      if (j.near) expect(j.beat).toBe(true)
    }
  })

  it("no forecast but nothing at all: zero weights everywhere is no guess", () => {
    const j = judge([0, 0, 0])
    expect(j.q).toBeNull()
    expect([j.beat, j.near, j.sure]).toEqual([false, false, false])
  })

  it("the goals say the numbers the page computes", () => {
    expect(GOAL_TEXT.beat).toContain("1.585")
    expect(GOAL_TEXT.near).toContain("1.36")
    expect(GOAL_TEXT.near).toContain("1.353")
    expect(GOAL_TEXT.sure).toContain("60%")
  })
})

describe("formatting", () => {
  it("bits, percentages and probabilities as the page writes them", () => {
    expect(fBits(Infinity)).toBe("无穷大")
    expect(fBits(0)).toBe("0.000")
    expect(fBits2(1)).toBe("1")
    expect(fBits2(2)).toBe("2")
    expect(fPct(1 / 3)).toBe("33.3%")
    expect(fPct(0.05)).toBe("5%")
    expect(fPct(0)).toBe("0%")
    expect(fPct(1)).toBe("100%")
    expect(fP(0.5)).toBe("0.5")
    expect(fP(0.125)).toBe("0.125")
    expect(fP(0.000977)).toBe("0.000977")
    expect(fP(0.000977 * 0.000977)).toBe("0.000000955")
  })

  it("the log sliders land exactly on whole bits", () => {
    for (let k = 0; k <= 10; k++) {
      const shown = Number((2 ** -k).toPrecision(3))
      expect(snapHalving(shown)).toBe(2 ** -k)
    }
    expect(snapHalving(0.3)).toBe(0.3)
  })

  it("the ruler holds both bars with room to spare", () => {
    expect(rulerSpan(3)).toEqual({ span: 8, every: 1 })
    expect(rulerSpan(7.5)).toEqual({ span: 12, every: 2 })
    expect(rulerSpan(20)).toEqual({ span: 20, every: 4 })
    for (let b = 0; b <= RULER_BITS; b += 0.1) expect(rulerSpan(b).span).toBeGreaterThanOrEqual(Math.min(b, RULER_BITS))
  })

  it("the chart's axis holds every finite column but the rarest", () => {
    // the least a weather can get is 1/41 (1 份 against 20 + 20): 5.36 bits, drawn cut with its value on top
    expect(bits(1 / 41)).toBeGreaterThan(Y_MAX)
    expect(bits(1 / 21)).toBeLessThan(Y_MAX)
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it(`${BITS_TITLE}: 1/2 and 1/4 make 1/8, 1 + 2 = 3 bits; both sliders to both ends`, () => {
    const { container } = render(<BitsLab />)
    expect(container.textContent).toContain("1.000 + 2.000 = 3.000")
    expect(bitsNote(P1_START, P2_START).text).toContain("0.125")
    for (const s of sliders())
      for (const v of [s.min, s.max]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    expect(bitsNote(1, 1).text).toContain("0 比特")
    expect(bitsNote(1, 0.5).text).toContain("甲一定发生")
  })

  it("the addition says ≈ when three decimals don't add up exactly, = when they do", () => {
    expect(addition(0.5, 0.25)).toBe("1.000 + 2.000 = 3.000")
    const r = rng(5)
    let approx = 0
    for (let i = 0; i < 300; i++) {
      const [a, b] = [0.01 + 0.98 * r.next(), 0.01 + 0.98 * r.next()]
      const s = addition(a, b)
      const [x, y, z] = s.split(/ [+=≈] /).map(Number)
      if (s.includes("≈")) approx++
      else expect(Math.round((x + y) * 1000)).toBe(Math.round(z * 1000))
    }
    expect(approx).toBeGreaterThan(0)
  })

  it(`${FORECAST_TITLE}: opens at a third each; every slider to both ends, and all three at 0`, () => {
    const { container } = render(<ForecastLab />)
    expect(container.textContent).toContain("(12 × 1.585 + 5 × 1.585 + 3 × 1.585) ÷ 20 ≈ 1.585 比特")
    for (const s of sliders())
      for (const v of [s.min, s.max]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    for (const s of sliders()) push(s, "0")
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    expect(container.textContent).toContain("还不算一个预报")
  })

  it("the notes and the worked average, on every forecast the sliders reach", () => {
    expect(forecastNote([12, 5, 3]).tone).toBe("good")
    expect(forecastNote([12, 5, 3]).text).toContain("正好是这份记录的熵")
    expect(forecastNote([10, 10, 0]).tone).toBe("bad")
    expect(forecastNote([10, 10, 0]).text).toContain("3 天")
    expect(forecastNote([18, 1, 1]).text).toContain("多云和雨的 8 天")
    expect(forecastNote([5, 5, 5]).text).toContain("1.585")
    expect(workings([0.25, 0.5, 0.25])).toBe("(12 × 2.000 + 5 × 1.000 + 3 × 2.000) ÷ 20 = 1.750 比特")
    for (const w of ALL_WEIGHTS) {
      expect(forecastNote(w).text).not.toMatch(/NaN|undefined|Infinity/)
      expect(workings(normalize(w)!)).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})
