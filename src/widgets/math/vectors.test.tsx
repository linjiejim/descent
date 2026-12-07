/**
 * math/vectors: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (vectors.ts), and the experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { rng } from "@/engine"
import { AlikeLab, note as alikeNote } from "./AlikeLab"
import { DotLab, note as dotNote, workings } from "./DotLab"
import { f2, num } from "./format"
import { vecValue } from "./VecNumbers"
import {
  CANDIDATES,
  JIA,
  TARGET_VEC,
  TWO_LEN,
  TWO_OFF,
  TWO_PROJ_SHARE,
  TWO_TIE_LEN,
  YI_DOUBLE,
  YI_OPPOSITE,
  YI_PAST,
  YI_RANGE,
  YI_SQUARE,
  YI_START,
  YI_STEP,
  angleBetween,
  cosine,
  dot,
  geometricDot,
  length,
  projection,
  ranking,
  scale,
  withTwo,
  type Vec,
} from "./vectors"

afterEach(cleanup)

/** Every point of the first experiment's grid. */
const GRID: Vec[] = (() => {
  const out: Vec[] = []
  for (let x = -YI_RANGE; x <= YI_RANGE; x += YI_STEP) for (let y = -YI_RANGE; y <= YI_RANGE; y += YI_STEP) out.push([x, y])
  return out
})()

describe("甲 (3, 1) and 乙 (1, 2): the numbers the text and the film say", () => {
  it("3 × 1 + 1 × 2 = 5", () => {
    expect(JIA).toEqual([3, 1])
    expect(YI_START).toEqual([1, 2])
    expect(dot(JIA, YI_START)).toBe(5)
    expect(workings(YI_START).byParts).toBe("3 × 1 + 1 × 2 = 3 + 2 = 5")
    expect(vecValue("dot")).toBe("5")
    expect(vecValue("dotWork")).toBe("3 × 1 + 1 × 2 = 5")
    expect(vecValue("lenWork")).toBe("√10 ≈ 3.16")
    expect(vecValue("selfDot")).toBe("10")
    expect(vecValue("past")).toBe("(−2, 1)")
    expect(vecValue("pastDot")).toBe("−5")
  })

  it("甲 is √10 ≈ 3.16 long, 乙 √5 ≈ 2.24; 甲 · 甲 = 10", () => {
    expect(length(JIA)).toBeCloseTo(Math.sqrt(10), 12)
    expect(dot(JIA, JIA)).toBe(10)
    expect(f2(length(JIA))).toBe("3.16")
    expect(f2(length(YI_START))).toBe("2.24")
  })

  it("the angle between them is 45°, the projection 1.58, the cosine similarity 0.71", () => {
    expect(angleBetween(JIA, YI_START)).toBeCloseTo(45, 9)
    expect(f2(projection(JIA, YI_START)!)).toBe("1.58")
    expect(f2(cosine(JIA, YI_START)!)).toBe("0.71")
    expect(vecValue("angle")).toBe("45°")
    expect(vecValue("cos")).toBe("0.71")
  })

  it("turned square to 甲 the dot product is 0; turned 45° further it is (−2, 1) and −5", () => {
    expect(length(YI_SQUARE)).toBeCloseTo(length(YI_START), 12)
    expect(angleBetween(JIA, YI_SQUARE)).toBeCloseTo(90, 9)
    expect(Math.abs(dot(JIA, YI_SQUARE))).toBeLessThan(1e-12)
    expect(YI_PAST[0]).toBeCloseTo(-2, 12)
    expect(YI_PAST[1]).toBeCloseTo(1, 12)
    expect(dot(JIA, YI_PAST)).toBeCloseTo(-5, 12)
    expect(angleBetween(JIA, YI_PAST)).toBeCloseTo(135, 9)
  })

  it("pointing exactly the other way (quiz 1's hint): (−3, −1), on the grid, 180°, dot product −10", () => {
    expect(YI_OPPOSITE).toEqual([-3, -1])
    expect(GRID.some(([x, y]) => x === YI_OPPOSITE[0] && y === YI_OPPOSITE[1])).toBe(true)
    expect(angleBetween(JIA, YI_OPPOSITE)).toBeCloseTo(180, 9)
    expect(cosine(JIA, YI_OPPOSITE)).toBeCloseTo(-1, 12)
    expect(dot(JIA, YI_OPPOSITE)).toBe(-10)
    expect(vecValue("opp")).toBe("(−3, −1)")
    expect(vecValue("oppDot")).toBe("−10")
  })

  it("stretched to twice its length: (2, 4), dot product 10, cosine similarity still 0.71", () => {
    expect(YI_DOUBLE).toEqual([2, 4])
    expect(dot(JIA, YI_DOUBLE)).toBe(10)
    expect(f2(cosine(JIA, YI_DOUBLE)!)).toBe("0.71")
    expect(cosine(JIA, YI_DOUBLE)).toBeCloseTo(cosine(JIA, YI_START)!, 12)
  })
})

describe("the two ways of getting the dot product agree", () => {
  it("position by position and 甲's length × the projection are equal on the whole grid", () => {
    for (const yi of GRID) expect(Math.abs(geometricDot(JIA, yi) - dot(JIA, yi)), `乙 = ${yi}`).toBeLessThan(1e-9)
  })

  it("and on random vectors in other directions and lengths", () => {
    const r = rng(5)
    for (let i = 0; i < 500; i++) {
      const a = [r.uniform(-5, 5), r.uniform(-5, 5)]
      const b = [r.uniform(-5, 5), r.uniform(-5, 5)]
      expect(Math.abs(geometricDot(a, b) - dot(a, b))).toBeLessThan(1e-9)
    }
  })

  it("the second way, as the page writes it (three decimals each, then ≈), rounds to the same two decimals as the first", () => {
    for (const yi of GRID) {
      const w = workings(yi)
      const [la, pr] = w.byGeometry.split(" × ").map((s) => Number(s.replace(/[()]/g, "").replace("−", "-")))
      expect(f2(la * pr), `乙 = ${yi}`).toBe(f2(w.dot))
      expect(f2(w.geo)).toBe(f2(w.dot))
    }
  })

  it("the sign follows the angle: under 90° positive, 90° zero, over 90° negative", () => {
    for (const yi of GRID) {
      const ang = angleBetween(JIA, yi)
      if (ang === null) continue
      const d = dot(JIA, yi)
      if (Math.abs(ang - 90) < 1e-9) expect(d).toBe(0)
      else if (ang < 90) expect(d).toBeGreaterThan(0)
      else expect(d).toBeLessThan(0)
    }
  })

  it("the notes say what the numbers say", () => {
    expect(dotNote(YI_START).text).toContain("45°")
    expect(dotNote(YI_START).text).toContain("正的（5）")
    expect(dotNote([-1, 3]).text).toContain("90°")
    expect(dotNote([-2, 1]).text).toContain("负的（−5）")
    expect(dotNote([0, 0]).text).toContain("没有方向")
    expect(dotNote([3, 1]).text).toContain("方向相同")
    for (const yi of GRID) expect(dotNote(yi).text).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe("cosine similarity", () => {
  it("stays between −1 and 1, is 1 for the same direction, −1 for the opposite, and ignores positive stretching", () => {
    const r = rng(7)
    for (let i = 0; i < 500; i++) {
      const d = 1 + r.int(8)
      const a = Array.from({ length: d }, () => r.uniform(-3, 3))
      const b = Array.from({ length: d }, () => r.uniform(-3, 3))
      const c = cosine(a, b)!
      expect(c).toBeGreaterThanOrEqual(-1 - 1e-12)
      expect(c).toBeLessThanOrEqual(1 + 1e-12)
      const k = r.uniform(0.1, 10)
      expect(cosine(scale(a, k), b)).toBeCloseTo(c, 10)
      expect(cosine(scale(a, -k), b)).toBeCloseTo(-c, 10)
      expect(dot(scale(a, k), b)).toBeCloseTo(k * dot(a, b), 8)
      expect(cosine(a, scale(a, k))).toBeCloseTo(1, 10)
      expect(cosine(a, scale(a, -k))).toBeCloseTo(-1, 10)
    }
    expect(cosine([0, 0], [1, 2])).toBeNull()
  })
})

describe("谁和目标最像", () => {
  const at = (rows: ReturnType<typeof ranking>, id: number) => rows.find((s) => s.c.id === id)!

  it("as it opens: by dot product 2, 3, 1, 4; by cosine similarity 1, 3, 2, 4", () => {
    const byDot = ranking(CANDIDATES, "dot")
    const byCos = ranking(CANDIDATES, "cos")
    expect(byDot.map((s) => s.c.id)).toEqual([2, 3, 1, 4])
    expect(byCos.map((s) => s.c.id)).toEqual([1, 3, 2, 4])
    expect(length(TARGET_VEC)).toBeCloseTo(2, 12)
    // the guess's explanation: target 2 long; No. 1 same way, 1 long; No. 2 60° off, 3 long, projection 1.5
    expect(at(byDot, 1).dot).toBeCloseTo(2, 12)
    expect(at(byDot, 2).proj).toBeCloseTo(1.5, 12)
    expect(at(byDot, 2).dot).toBeCloseTo(3, 12)
    expect(at(byDot, 1).cos).toBeCloseTo(1, 12)
    expect(at(byDot, 2).cos).toBeCloseTo(0.5, 12)
    expect(at(byDot, 3).dot).toBeCloseTo(2 * 1.6 * Math.cos((40 * Math.PI) / 180), 12)
    expect(at(byDot, 4).dot).toBeCloseTo(-2, 12)
    expect(vecValue("oneDot")).toBe("2")
    expect(vecValue("twoDot")).toBe("3")
    expect(vecValue("twoProj")).toBe("1.5")
    expect(vecValue("oneCos")).toBe("1")
    expect(vecValue("twoCos")).toBe("0.5")
    expect(vecValue("oneRankByDot")).toBe("3")
    expect([vecValue("targetLen"), vecValue("oneLen"), vecValue("twoLen"), vecValue("twoOff")]).toEqual(["2", "1", "3", "60°"])
  })

  it("the guess: at 60° No. 2 projects half its length, so it catches up with No. 1 at length 2", () => {
    expect(TWO_PROJ_SHARE).toBe(0.5) // the question says 「一半」
    expect(TWO_TIE_LEN).toBe(2)
    expect(vecValue("tieLen")).toBe("2")
    const rows = ranking(withTwo(TWO_TIE_LEN, 60), "dot")
    expect(at(rows, 2).dot).toBeCloseTo(at(rows, 1).dot, 12)
    expect(at(rows, 2).proj).toBeCloseTo(TWO_PROJ_SHARE * TWO_TIE_LEN, 12)
    // the experiment's slider reaches it
    expect(TWO_TIE_LEN).toBeGreaterThanOrEqual(TWO_LEN.min)
    expect(TWO_TIE_LEN).toBeLessThanOrEqual(TWO_LEN.max)
  })

  it("No. 2 at 60° ties No. 1 on the dot product at length 2, passes it above 2, and leads above 2.45", () => {
    const rank = (len: number) => ranking(withTwo(len, 60), "dot").map((s) => s.c.id)
    expect(Math.abs(at(ranking(withTwo(2, 60), "dot"), 2).dot - 2)).toBeLessThan(1e-9)
    expect(rank(1.9).indexOf(2)).toBeGreaterThan(rank(1.9).indexOf(1))
    expect(rank(2.1).indexOf(2)).toBeLessThan(rank(2.1).indexOf(1))
    expect(rank(2.4)[0]).toBe(3)
    expect(rank(2.5)[0]).toBe(2)
  })

  it("stretching No. 2 never moves the cosine ranking; turning it does", () => {
    for (let off = TWO_OFF.min; off <= TWO_OFF.max; off += TWO_OFF.step) {
      const ref = ranking(withTwo(TWO_LEN.min, off), "cos").map((s) => s.c.id)
      for (let len = TWO_LEN.min; len <= TWO_LEN.max + 1e-9; len += 0.5) expect(ranking(withTwo(len, off), "cos").map((s) => s.c.id)).toEqual(ref)
    }
    expect(ranking(withTwo(3, 0), "cos")[0].c.id).toBe(1) // tie with No. 1 at cosine 1: the list keeps No. 1 first
    expect(ranking(withTwo(3, 10), "cos").map((s) => s.c.id)).toEqual([1, 2, 3, 4])
  })

  it("the notes read the ranking right, everywhere on the sliders", () => {
    expect(alikeNote(ranking(CANDIDATES, "dot"), "dot")).toContain("2 号排第一")
    expect(alikeNote(ranking(CANDIDATES, "dot"), "dot")).toContain("排第 3")
    expect(alikeNote(ranking(CANDIDATES, "cos"), "cos")).toContain("1 号排第一")
    expect(alikeNote(ranking(withTwo(2, 60), "dot"), "dot")).not.toContain("并列") // 3 号 is first there
    expect(alikeNote(ranking(withTwo(3, 0), "cos"), "cos")).toContain("并列")
    for (let off = TWO_OFF.min; off <= TWO_OFF.max; off += TWO_OFF.step)
      for (let len = TWO_LEN.min; len <= TWO_LEN.max + 1e-9; len += TWO_LEN.step)
        for (const by of ["dot", "cos"] as const) expect(alikeNote(ranking(withTwo(Math.round(len * 10) / 10, off), by), by)).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it("拖动乙，看点积: both sliders to both ends", () => {
    const { container } = render(<DotLab />)
    expect(container.textContent).toContain("3 × 1 + 1 × 2 = 3 + 2 = 5")
    // three decimals multiplied are not exactly 5 (4.999…), so the page says ≈
    expect(container.textContent).toContain("3.162 × 1.581 ≈ 5.00")
    expect(container.textContent).toContain("为负时：落在甲的反方向")
    for (const s of sliders()) {
      for (const v of [s.min, s.max, "0"]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
    // both at 0: the zero vector
    for (const s of sliders()) push(s, "0")
    expect(container.textContent).toContain("没有方向")
  })

  it("谁和目标最像: both sliders to both ends, in both rankings", () => {
    const { container } = render(<AlikeLab />)
    expect(container.textContent).toContain("2 号排第一")
    for (const label of ["按点积排", "按余弦相似度排"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const s of sliders())
        for (const v of [s.min, s.max]) {
          push(s, v)
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
  })

  it("formats a number on the grid as typed", () => {
    expect(num(-1.5)).toBe("−1.5")
    expect(num(-0)).toBe("0")
  })
})
