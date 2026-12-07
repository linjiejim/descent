/**
 * The numbers the 向量与点积 film shows and says, against the lesson's own vectors (src/widgets/math/vectors.ts): the
 * film draws 乙 from the narration's beats and computes every number from where it is, and these are the moments
 * the narration names.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB2, MEASURE_LABEL } from "@/widgets/math/AlikeLab"
import { LAB_TITLE as LAB1 } from "@/widgets/math/DotLab"
import { f2 } from "@/widgets/math/format"
import { CANDIDATES, JIA, TARGET_VEC, TWO_LEN, YI_DOUBLE, YI_PAST, YI_START, angleBetween, cosine, dot, length, projection } from "@/widgets/math/vectors"
import { FILM_NUMBERS, STRIP, film, twoAt, yiAt } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const at = (t: number) => {
  const { v, len, rel } = yiAt(t, b)
  return { v, len, rel, dot: dot(JIA, v), cos: cosine(JIA, v)!, angle: angleBetween(JIA, v)!, proj: projection(JIA, v)! }
}

describe("向量与点积 film: what it says is what it shows", () => {
  it("甲 (3, 1) and 乙 (1, 2), and 3 × 1 + 1 × 2 = 5", () => {
    expect(FILM_NUMBERS.jia).toEqual([3, 1])
    expect(FILM_NUMBERS.yi).toEqual([1, 2])
    expect(line("list").caption).toContain("甲是 (3, 1)，乙是 (1, 2)")
    expect(FILM_NUMBERS.products).toEqual([3, 2])
    expect(FILM_NUMBERS.dot).toBe(5)
    expect(line("five").caption).toContain("3 × 1 + 1 × 2 = 5")
  })

  it("甲 is √10 ≈ 3.16 long, and its dot product with itself is 10", () => {
    expect(FILM_NUMBERS.lenJia).toBe("3.16")
    expect(line("len").caption).toContain("3² + 1² = 10")
    expect(line("len").caption).toContain("3.16")
    expect(FILM_NUMBERS.self).toBe(10)
    expect(line("self").caption).toContain("3 × 3 + 1 × 1 = 10")
  })

  it("the dot product is 甲's length × the projection: 3.16 × 1.58 ≈ 5", () => {
    expect(FILM_NUMBERS.proj).toBe("1.58")
    expect(line("equals").caption).toContain(`${FILM_NUMBERS.lenJia} × ${FILM_NUMBERS.proj} ≈ ${FILM_NUMBERS.dot}`)
    expect(Number(FILM_NUMBERS.lenJia) * Number(FILM_NUMBERS.proj)).toBeCloseTo(5, 1)
  })

  it("乙 turns as the narration says: under 90° positive, square at 0, past 90° negative (−5)", () => {
    const before = at(b.equals)
    expect(before.v[0]).toBeCloseTo(1, 9)
    expect(before.v[1]).toBeCloseTo(2, 9)
    const pos = at(b.positive)
    expect(pos.angle).toBeLessThan(90)
    expect(pos.dot).toBeGreaterThan(0)
    expect(pos.proj).toBeGreaterThan(0)
    for (const t of [b.square + 0.4, b.point, b.zeroVal]) {
      expect(Math.abs(at(t).dot), `t = ${t}`).toBeLessThan(1e-9)
      expect(at(t).angle).toBeCloseTo(90, 6)
    }
    for (const t of [b.opposite, b.negative]) {
      const n = at(t)
      expect(n.v[0]).toBeCloseTo(YI_PAST[0], 9)
      expect(n.v[1]).toBeCloseTo(YI_PAST[1], 9)
      expect(n.dot).toBeCloseTo(-5, 9)
      expect(n.proj).toBeLessThan(0)
    }
    expect(FILM_NUMBERS.past).toBeCloseTo(-5, 12)
    expect(Math.abs(FILM_NUMBERS.square)).toBeLessThan(1e-12)
  })

  it("stretched to twice its length the projection and the dot product double: 5 → 10", () => {
    expect(line("stretch").caption).toContain("点积从 5 变成 10")
    const s = at(b.ten2)
    expect(s.v[0]).toBeCloseTo(YI_DOUBLE[0], 9)
    expect(s.v[1]).toBeCloseTo(YI_DOUBLE[1], 9)
    expect(s.dot).toBeCloseTo(10, 9)
    expect(f2(s.proj)).toBe("3.16")
    expect(FILM_NUMBERS.double.dot).toBe(10)
    // the direction did not move while it grew
    expect(at(b.keepDir).rel).toBeCloseTo(45, 9)
    expect(at(b.ten2).rel).toBeCloseTo(45, 9)
  })

  it("cosine similarity: 1 same way, 0 square, −1 opposite, 0.71 at 45° and still 0.71 stretched", () => {
    expect(line("range").caption).toContain("方向相同是 1，互相垂直是 0，方向相反是 −1")
    expect(at(b.sameDir + 0.3).cos).toBeCloseTo(1, 9)
    expect(at(b.perp0 + 0.3).cos).toBeCloseTo(0, 9)
    expect(at(b.oppDir + 0.3).cos).toBeCloseTo(-1, 9)
    expect(line("name").caption).toContain("45°")
    expect(line("name").caption).toContain("0.71")
    expect(FILM_NUMBERS.angle).toBe(45)
    expect(FILM_NUMBERS.cos).toBe("0.71")
    for (const t of [b.angle45, b.cos71]) {
      expect(at(t).angle).toBeCloseTo(45, 6)
      expect(at(t).len).toBeCloseTo(length(YI_START), 9)
      expect(f2(at(t).cos)).toBe("0.71")
    }
    expect(line("keep").caption).toContain("还是 0.71")
    for (const t of [b.still, b.removed]) {
      expect(at(t).len).toBeCloseTo(2 * length(YI_START), 9)
      expect(f2(at(t).cos)).toBe("0.71")
    }
    expect(FILM_NUMBERS.double.cos).toBe("0.71")
  })

  it("the 300-number vectors are summed to the number on screen", () => {
    expect(STRIP.a.length).toBe(300)
    expect(STRIP.c.length).toBe(300)
    expect(FILM_NUMBERS.strip.sum).toBe(dot(STRIP.a, STRIP.c))
    expect(STRIP.prod.reduce((s, x) => s + x, 0)).toBe(STRIP.sum)
  })

  it("names the experiments and their controls the way the page does, and keeps the prediction's numbers off screen", () => {
    expect(LAB1).toBe("拖动乙，看点积")
    expect(LAB2).toBe("谁和目标最像")
    expect(line("todo1").text).toContain("拖动乙的箭头")
    expect(line("todo3").text).toContain(LAB2)
    expect(line("todo3").text).toContain("四个候选")
    expect(CANDIDATES).toHaveLength(4)
    expect(line("todo4").caption).toContain("把 2 号拉长、缩短")
    expect(MEASURE_LABEL.dot).toContain("点积")
    expect(MEASURE_LABEL.cos).toContain("余弦相似度")
    // the guess asks how long No. 2 (60° off, projecting half its length) must be to catch up: the film says none of it
    const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")
    expect(all).not.toMatch(/60°|六十度|(?<![\d.])1\.5(?!\d)|一点五(?!八)|一半/)
  })

  it("chapter 6: No. 2 starts where the experiment opens, is stretched, then shrunk, and stays on its slider's range", () => {
    const two = CANDIDATES.find((c) => c.id === 2)!
    const len = (t: number) => length(twoAt(t, b))
    expect(len(b.four)).toBeCloseTo(two.len, 9)
    expect(angleBetween(TARGET_VEC, twoAt(b.four, b))).toBeCloseTo(two.off, 6)
    expect(len(b.shrinkTwo - 0.05)).toBeGreaterThan(two.len)
    expect(len(b.ranks)).toBeLessThan(two.len)
    for (let t = b.todo3; t <= film.timing.duration; t += 0.1) {
      expect(len(t)).toBeGreaterThanOrEqual(TWO_LEN.min)
      expect(len(t)).toBeLessThanOrEqual(TWO_LEN.max + 1e-9)
    }
  })

  it("the poster is the projection with its formula, chapter 3", () => {
    expect(film.poster).toBeGreaterThan(b.timesProj)
    expect(film.poster).toBeLessThan(b.turn)
  })
})
