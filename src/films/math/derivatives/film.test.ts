/**
 * The numbers the 导数 film shows and says, against the lesson's own curves (src/widgets/math/derivatives.ts): the
 * film draws its point and secants from the narration's beats and computes every number from where they are, and
 * these are the moments the narration names.
 */
import { describe, expect, it } from "vitest"
import { DIST_LABEL, LAB_TITLE as LAB2 } from "@/widgets/math/DownhillLab"
import { LAB_TITLE as LAB1 } from "@/widgets/math/SlopeLab"
import { DOWNHILL_START, FILM_X, FLATS, HILLS, SQUARE, downhillMove } from "@/widgets/math/derivatives"
import { f3 } from "@/widgets/math/derivFormat"
import { FILM_NUMBERS, film, mixAt, pointAt, viewAt } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("导数 film: what it says is what it shows", () => {
  it("y = x² at 1: moving 1 to 2 the curve rises 3, and 3 ÷ 1 = 3", () => {
    expect(FILM_NUMBERS.x).toBe(1)
    expect(FILM_NUMBERS.y).toBe(1)
    expect(FILM_NUMBERS.step1).toEqual({ to: 2, y: 4, rise: 3 })
    expect(line("square").caption).toContain("站在 x = 1，函数值也是 1")
    expect(line("step1").caption).toContain("往右挪 1，到 2，函数值是 4，涨了 3")
    expect(line("slope").caption).toContain("3 ÷ 1 = 3")
    expect(FILM_NUMBERS.right[0]).toBe("3")
  })

  it("moving 0.1 and 0.01: 2.1 and 2.01 to the right, 1.9 and 1.99 from the left, both closing in on 2", () => {
    expect(FILM_NUMBERS.right).toEqual(["3", "2.1", "2.01"])
    expect(FILM_NUMBERS.left.slice(1)).toEqual(["1.9", "1.99"])
    expect(line("closer").caption).toContain("挪 0.1，斜率是 2.1；挪 0.01，是 2.01")
    expect(line("left").caption).toContain("是 1.9、1.99")
    expect(line("left").caption).toContain("同一个数：2")
    expect(FILM_NUMBERS.d).toBe("2")
  })

  it("the derivative of y = x² is 2x, and the point sweeps the curve while the narration says so", () => {
    expect(line("fn").caption).toContain("2x")
    for (const x of [-1.5, -1, 0, 0.5, 1, 1.5]) expect(SQUARE.d(x)).toBe(2 * x)
    expect(pointAt(b.every + 1.8, b)).toBeCloseTo(-1.5, 6)
    expect(pointAt(b.double + 0.3, b)).toBeGreaterThan(1)
    expect(pointAt(b.sign, b)).toBeCloseTo(FILM_X, 9)
  })

  it("at 1 the derivative is 2 and positive, at −1 it is −2; the two points are as high", () => {
    expect(line("sign").caption).toContain("站在 1，导数是 2，正的")
    expect(line("neg").caption).toContain("站到 −1，导数是 −2")
    expect(FILM_NUMBERS.neg).toEqual({ x: -1, d: "−2", y: 1 })
    expect(pointAt(b.rDown, b)).toBeCloseTo(-1, 9)
    expect(pointAt(b.est + 1, b)).toBeCloseTo(1, 9)
  })

  it("0.1 to the left: the estimate −0.2, the curve −0.19; 0.5: −1 down to 0, the curve −0.75; the gaps 0.01 and 0.25", () => {
    expect(line("example").caption).toContain("往左挪 0.1：估算降 0.2，实际降 0.19")
    expect(FILM_NUMBERS.near).toEqual({ s: -0.1, est: "−0.2", act: "−0.19", gap: "0.01" })
    expect(line("far").caption).toContain("往左挪 0.5，估算要降 1，降到 0")
    expect(line("actual").caption).toContain("实际只降 0.75")
    expect(FILM_NUMBERS.far).toEqual({ s: -0.5, est: "−1", to: "0", act: "−0.75", gap: "0.25" })
  })

  it("the second curve goes through the same point with the same derivative, its valley at −1", () => {
    expect(line("twin").caption).toContain("导数也是 2，谷底却在 −1")
    expect(FILM_NUMBERS.other.y).toBe(FILM_NUMBERS.y)
    expect(FILM_NUMBERS.other.d).toBe(FILM_NUMBERS.d)
    expect(FILM_NUMBERS.other.bottom).toBe(-1)
    expect(FILM_NUMBERS.other.bottomSlope).toBe(0)
  })

  it("chapter 5: the walk goes down every hop and ends in the right valley; the hilltop and the valleys are flat", () => {
    const w = FILM_NUMBERS.walk
    expect(w[0]).toBe(2)
    for (let i = 1; i < w.length; i++) expect(HILLS.f(w[i])).toBeLessThan(HILLS.f(w[i - 1]))
    expect(Math.abs(w.at(-1)! - 1.25)).toBeLessThan(0.01)
    // the point is in the right valley (exactly) when the narration says the tangent is flat there, on the hilltop at 「山顶」
    // 「已经很接近」: the last hop is near the valley but not on it (the readout still shows a small, nonzero slope)
    expect(Math.abs(pointAt(b.flatT, b) - 1.25)).toBeLessThan(0.01)
    expect(pointAt(b.flatT, b)).not.toBe(1.25)
    expect(Math.abs(HILLS.d(pointAt(b.putAt - 0.3, b))!)).toBeGreaterThan(0.01)
    expect(pointAt(b.zero, b)).toBe(1.25)
    expect(HILLS.d(pointAt(b.zero, b))).toBe(0)
    expect(pointAt(b.hilltop, b)).toBeCloseTo(0.25, 6)
    expect(pointAt(b.reach + 0.6, b)).toBeCloseTo(1.25, 6)
    expect(FLATS.map((p) => p.kind)).toEqual(["valley", "hill", "valley"])
    expect(FLATS[2].lowest).toBe(false)
    expect(FLATS[0].lowest).toBe(true)
  })

  it("the curve is the hills curve in chapters 1 and 5, y = x² in 2 to 4", () => {
    expect(mixAt(b.stand, b)).toBe(0)
    for (const at of [b.step1, b.sign, b.far, b.small]) expect(mixAt(at, b)).toBe(1)
    for (const at of [b.walk, b.localMin, b.bowl]) expect(mixAt(at, b)).toBe(0)
    // zoomed in a hundredfold when the narration says it is nearly straight
    expect(viewAt(b.straight, b).hw).toBeLessThan(0.03)
  })

  it("names the experiments, their control and the closing card the way the page does", () => {
    expect(LAB1).toBe("挪一点点，看斜率")
    expect(LAB2).toBe("哪边是下坡")
    expect(DIST_LABEL).toBe("往下坡挪多远")
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo2").text).toContain(LAB2)
    expect(line("todo3").text).toContain(DIST_LABEL)
    expect(line("todo2").text).toContain("三个地方")
    expect(FLATS).toHaveLength(3)
  })

  it("keeps the prediction's answer out: no step that ends higher, none of its numbers", () => {
    const p = downhillMove(HILLS, DOWNHILL_START.x, DOWNHILL_START.dist)
    for (const n of [f3(p.slope), f3(Math.abs(p.estimate)), f3(p.actual)]) expect(all).not.toContain(n)
    expect(all).not.toMatch(/反而|升高|越过|零点五五|零点七零/)
  })

  it("the poster is the tangent at 1, chapter 2", () => {
    expect(film.poster).toBeGreaterThan(b.isSlope)
    expect(film.poster).toBeLessThan(b.fn)
  })
})
