/**
 * math/high-dimensions: the numbers the lesson text, the two experiments and the film quote, against the functions
 * that compute them (highdim.ts), the exact formula against closed forms, and the experiments pushed to every corner
 * of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { AngleLab, LAB_TITLE as LAB1, exactBins, note as angleNote, yTop } from "./AngleLab"
import { DistanceLab, LAB_TITLE as LAB2, groups, note as distNote } from "./DistanceLab"
import { PACK, QUIZ_COS, QUIZ_DIM, hdValue } from "./HighDimNumbers"
import {
  ANGLE_SEED,
  BAND,
  BINS,
  COS_MARK,
  DIMS,
  DIRECTIONS,
  DIST_SEED,
  PAIRS,
  POINTS,
  WALK_DIM,
  almostSquareCount,
  angleBelow,
  angleOf,
  angleSample,
  angleShare,
  cosAbove,
  distanceSample,
  dotOf,
  pct,
  randomVectors,
  typicalCos,
  walkTypical,
  walks,
} from "./highdim"

afterEach(cleanup)

describe("the exact distribution of the angle", () => {
  it("is flat in two dimensions: P(angle ≤ θ) = θ / 180°", () => {
    for (const a of [0, 10, 45, 78.46, 90, 135, 180]) expect(angleBelow(2, a)).toBeCloseTo(a / 180, 6)
  })

  it("follows the sphere's zones in three: P(angle ≤ θ) = (1 − cos θ) / 2", () => {
    for (const a of [0, 30, 60, 90, 120, 179]) expect(angleBelow(3, a)).toBeCloseTo((1 - Math.cos((a * Math.PI) / 180)) / 2, 6)
  })

  it("has a root mean square cosine of exactly 1/√d", () => {
    for (const d of [2, 3, 10, 100, 300, 1000]) {
      // E[cos²] from the cumulative distribution in 0.05° strips
      let m = 0
      for (let a = 0; a < 180; a += 0.05) m += Math.cos(((a + 0.025) * Math.PI) / 180) ** 2 * angleShare(d, a, a + 0.05)
      expect(Math.sqrt(m) / typicalCos(d), `d = ${d}`).toBeCloseTo(1, 3)
    }
  })

  it("is symmetric round 90° and sums to 1", () => {
    for (const d of DIMS) {
      expect(angleBelow(d, 180)).toBeCloseTo(1, 9)
      expect(angleBelow(d, 90)).toBeCloseTo(0.5, 6)
      expect(exactBins(d).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9)
    }
  })
})

describe("实验一「随机方向的夹角」: the sample and the numbers the lesson quotes", () => {
  it("draws 80 directions, 3160 pairs, the same set every time for a seed", () => {
    expect(DIRECTIONS).toBe(80)
    expect(PAIRS).toBe(3160)
    expect(hdValue("dirs")).toBe("80")
    expect(hdValue("pairs")).toBe("3160")
    const a = angleSample(30, 12345)
    angleSample(30, 999)
    expect(angleSample(30, 12345)).toBe(a)
    expect(Array.from(angleSample(30, 12345).cos)).toEqual(Array.from(a.cos))
    for (const d of DIMS) expect(angleSample(d).bins.reduce((s, n) => s + n, 0)).toBe(PAIRS)
  })

  it("N1, the guess: in two dimensions 43.6% of random pairs have a cosine above 0.2, by the formula and in the sample", () => {
    expect(COS_MARK).toBe(0.2)
    expect(cosAbove(2, 0.2)).toBeCloseTo(Math.acos(0.2) / Math.PI, 6)
    expect(hdValue("above2")).toBe("43.6%")
    expect(angleSample(2).above).toBe(1378)
    expect(pct(angleSample(2).above / PAIRS)).toBe("43.6%")
  })

  it("N2, the guess's answer: at 300 dimensions fewer than one pair in a thousand, about one in four thousand; none of the 3160", () => {
    const p = cosAbove(300, 0.2)
    expect(p).toBeLessThan(0.001)
    expect(1 / p).toBeGreaterThan(3500)
    expect(1 / p).toBeLessThan(4500)
    expect(hdValue("above300")).toBe("0.024%")
    expect(hdValue("typ300")).toBe("0.058")
    // 「0.2 是它的三倍多」
    expect(0.2 / typicalCos(300)).toBeGreaterThan(3)
    expect(0.2 / typicalCos(300)).toBeLessThan(4)
    const s = angleSample(300)
    expect(s.above).toBe(0)
    expect(hdValue("above300Sample")).toBe("0")
    expect(s.typical.toFixed(3)).toBe("0.058")
    // the slider reaches 300
    expect(DIMS).toContain(300)
  })

  it("N3 and N5: the share between 80° and 100° is 11.1% in two dimensions and over nine in ten at 100", () => {
    expect(angleShare(2, 80, 100)).toBeCloseTo(1 / 9, 6)
    expect(hdValue("band2")).toBe("11.1%")
    expect(angleShare(100, 80, 100)).toBeGreaterThan(0.9)
    expect(angleSample(100).inBand).toBeGreaterThan(0.9)
    expect(hdValue("band100")).toBe("91.8%")
    expect(BAND).toEqual([80, 100])
  })

  it("N4: at 1000 dimensions over 99% fall between 85° and 95°, by the formula and in the sample", () => {
    expect(angleShare(1000, 85, 95)).toBeGreaterThan(0.99)
    const s = angleSample(1000)
    const inside = Array.from(s.cos).filter((c) => angleOf(c) >= 85 && angleOf(c) <= 95).length / PAIRS
    expect(inside).toBeGreaterThan(0.99)
  })

  it("the sample's typical cosine follows 1/√d at every step of the slider", () => {
    for (const d of DIMS) {
      const s = angleSample(d)
      expect(s.typical / typicalCos(d), `d = ${d}`).toBeGreaterThan(0.93)
      expect(s.typical / typicalCos(d), `d = ${d}`).toBeLessThan(1.07)
    }
  })

  it("the <Deeper>'s largest pair at 1000 dimensions is about 4 times the typical size", () => {
    const s = angleSample(1000)
    expect(hdValue("max1000")).toBe(s.maxAbs.toFixed(3))
    expect(hdValue("maxTimes1000")).toBe("4")
    expect(hdValue("typ1000")).toBe("0.032")
  })

  it("小测 1: 768 dimensions, a typical cosine of 0.036, 0.15 is 4.2 times it, and above it under one in ten thousand", () => {
    expect(QUIZ_DIM).toBe(768)
    expect(QUIZ_COS).toBe(0.15)
    expect(hdValue("typQuiz")).toBe("0.036")
    expect(hdValue("timesQuiz")).toBe("4.2")
    expect(cosAbove(768, 0.15)).toBeLessThan(1e-4)
    expect(hdValue("aboveQuiz")).toBe("0.0015%")
    expect(hdValue("quizAngle")).toBe("81°")
  })

  it("the notes and the y axis read right at every step, with another seed too", () => {
    for (const seed of [ANGLE_SEED, ANGLE_SEED + 1])
      for (const d of DIMS) {
        const s = angleSample(d, seed)
        const text = angleNote(s)
        expect(text).not.toMatch(/NaN|undefined|Infinity/)
        expect(text.startsWith(`${d} 维`)).toBe(true)
        const top = yTop(s)
        expect(Math.max(...s.bins) / PAIRS).toBeLessThanOrEqual(top)
        expect(Math.max(...exactBins(d))).toBeLessThanOrEqual(top)
      }
    expect(BINS).toBe(36)
  })
})

describe("实验二「最近和最远」", () => {
  it("N8: scattered at random, the farthest is 26.2 times the nearest in two dimensions and 1.1 times at 1000", () => {
    expect(POINTS).toBe(400)
    expect(hdValue("points")).toBe("400")
    const two = distanceSample(2, "random")
    expect(two.ratio).toBeGreaterThan(20)
    expect(two.ratio).toBeLessThan(30)
    expect(hdValue("ratio2")).toBe("26.2")
    const k = distanceSample(1000, "random")
    expect(k.ratio.toFixed(1)).toBe("1.1")
    expect(hdValue("ratio1000")).toBe("1.1")
    // the ratio falls as d grows, step by step on the slider (this seed)
    const ratios = DIMS.map((d) => distanceSample(d, "random").ratio)
    expect(ratios[ratios.length - 1]).toBeLessThan(ratios[0])
    for (let i = 4; i < ratios.length; i++) expect(ratios[i]).toBeLessThan(ratios[i - 1])
  })

  it("N8: in clumps at 1000 dimensions the query's clump sits within 29% of the farthest, every other point beyond 90%", () => {
    const s = distanceSample(1000, "clusters")
    const g = groups(s)
    expect(g.sameMax).toBeLessThan(0.3)
    expect(g.otherMin).toBeGreaterThan(0.9)
    expect(hdValue("cluSame1000")).toBe("28.8%")
    expect(hdValue("cluOther1000")).toBe("90.9%")
    expect(s.same.filter(Boolean).length).toBe(POINTS / 8)
    // the nearest point is in the query's clump
    expect(s.same[s.nearestAt]).toBe(true)
    // inside the clump the dots bunch too: its nearest is over three quarters of its farthest
    const own = Array.from(s.dist).filter((_, k) => s.same[k])
    expect(Math.min(...own) / Math.max(...own)).toBeGreaterThan(0.75)
  })

  it("the notes read right at every step, both layouts, another seed too", () => {
    for (const seed of [DIST_SEED, DIST_SEED + 1])
      for (const layout of ["random", "clusters"] as const)
        for (const d of DIMS) {
          const s = distanceSample(d, layout, seed)
          const n = distNote(s)
          expect(n.text).not.toMatch(/NaN|undefined|Infinity/)
          expect(Number.isFinite(s.ratio)).toBe(true)
        }
    expect(distNote(distanceSample(1000, "random")).text).toContain("近不了多少")
    expect(distNote(distanceSample(1000, "clusters")).text).toContain("两边的距离分开了")
    expect(distNote(distanceSample(1000, "clusters")).text).toContain("挤在一起")
  })

  it("the clump note claims only what the distances show: overlap at 2 dimensions, a spread inside the clump where there is one", () => {
    expect(distNote(distanceSample(2, "clusters")).text).toContain("有重叠")
    // the default 5 dimensions: the two groups' distances are apart, yet inside the clump the farthest is several times the nearest
    const s5 = distanceSample(5, "clusters")
    const g5 = groups(s5)
    expect(g5.sameMax).toBeLessThan(g5.otherMin)
    expect(g5.sameRatio).toBeCloseTo(3.93, 2)
    expect(distNote(s5).text).toContain("同团最远约是同团最近的 3.9 倍")
    expect(hdValue("second1000")).toBe("1.01")
    expect(hdValue("expect300")).toBe("0.8")
  })
})

describe("the film's chapter 2 and the quizzes' arithmetic", () => {
  it("N7: 300-number vectors: squares add up to about 300, lengths about 17, the dot product's typical size about 17", () => {
    const ws = walks()
    expect(WALK_DIM).toBe(300)
    // 「大多在三百上下」「长度大多在十七上下」: of the 122 vectors, 118 within 300 ± 50, 113 between 15.5 and 18.5 long
    const sqs = ws.flatMap((w) => [dotOf(w.a, w.a), dotOf(w.b, w.b)])
    expect(sqs.length).toBe(122)
    expect(sqs.filter((q) => Math.abs(q - 300) <= 50).length).toBe(118)
    expect(sqs.filter((q) => Math.sqrt(q) >= 15.5 && Math.sqrt(q) <= 18.5).length).toBe(113)
    const typ = walkTypical(ws)
    expect(typ).toBeGreaterThan(15.5)
    expect(typ).toBeLessThan(19)
    expect(Math.round(Math.sqrt(300))).toBe(17)
    // 17 ÷ (17 × 17) ≈ 0.06, and 1/√300 says the same
    expect((17 / (17 * 17)).toFixed(2)).toBe("0.06")
    expect(typicalCos(300).toFixed(2)).toBe("0.06")
  })

  it("小测 3: the dot product's typical size is √d: about 8 at 64 numbers, 16 at 256 (2000 seeded pairs each)", () => {
    for (const [d, want] of [
      [64, 8],
      [256, 16],
    ]) {
      const vs = randomVectors(d, 4000, 64 + d)
      let sq = 0
      for (let i = 0; i < 4000; i += 2) sq += dotOf(vs[i], vs[i + 1]) ** 2
      const rms = Math.sqrt(sq / 2000)
      expect(Math.sqrt(d)).toBe(want)
      expect(rms / want).toBeGreaterThan(0.93)
      expect(rms / want).toBeLessThan(1.07)
    }
  })

  it("N9: in 1000 dimensions at least 22026 directions can be found with every |cos| below 0.2, 22 times the dimension", () => {
    expect(PACK).toEqual({ d: 1000, eps: 0.2 })
    const n = almostSquareCount(1000, 0.2)
    expect(n).toBe(22026)
    // the counting argument holds at n and fails at n + 1
    expect(n * n * Math.exp((-1000 * 0.2 * 0.2) / 2)).toBeLessThanOrEqual(1)
    expect((n + 1) * (n + 1) * Math.exp((-1000 * 0.2 * 0.2) / 2)).toBeGreaterThan(1)
    expect(hdValue("pack")).toBe("22026")
    expect(hdValue("packTimes")).toBe("22")
  })

  it("formats shares the way the page writes them", () => {
    expect(pct(0)).toBe("0%")
    expect(pct(1)).toBe("100%")
    expect(pct(0.99999)).toBe(">99.9%")
    expect(pct(0.436)).toBe("43.6%")
    expect(pct(0.00024)).toBe("0.024%")
    expect(pct(1e-12)).toBe("<0.0001%")
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it(`${LAB1}: the dimension to both ends, another set of directions`, () => {
    const { container } = render(<AngleLab />)
    expect(container.textContent).toContain(LAB1)
    expect(container.textContent).toContain("2 维：柱子差不多一样高")
    for (const s of sliders())
      for (const v of [s.max, s.min, "9"]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    // index 9 is 300 dimensions: the guess's answer is on the page
    expect(container.textContent).toContain("300 维")
    expect(container.textContent).toContain(`0 / ${PAIRS} 对`)
    expect(container.textContent).toContain("1/√300 = 0.058")
    fireEvent.click(screen.getByRole("button", { name: "换一批" }))
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })

  it(`${LAB2}: the dimension to both ends, in both layouts`, () => {
    const { container } = render(<DistanceLab />)
    expect(container.textContent).toContain(LAB2)
    for (const label of ["随机撒", "成团（8 团）"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const s of sliders())
        for (const v of [s.max, s.min]) {
          push(s, v)
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
    push(sliders()[0], String(DIMS.length - 1))
    expect(container.textContent).toContain("两边的距离分开了")
    fireEvent.click(screen.getByRole("radio", { name: "随机撒" }))
    expect(container.textContent).toContain("1.1 倍")
  })
})
