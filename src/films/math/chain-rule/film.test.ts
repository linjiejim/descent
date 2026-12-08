/**
 * The numbers the 偏导、梯度与链式法则 film shows and says, against the lesson's own function (src/widgets/math/chain.ts):
 * the film computes every number from the same layers, partials and nudge as the experiments, and these are the
 * moments the narration names.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB2, STEPS } from "@/widgets/math/ChainStepThrough"
import { LAB_TITLE as LAB1 } from "@/widgets/math/DirectionLab"
import { LONG, NUDGE, PREDICT_TO, QUIZ_CHAIN, START, directional, gradient, layers, nudge, partials } from "@/widgets/math/chain"
import { FILM_NUMBERS, dirAt, film, wiggle } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")
const slopeAt = (t: number) => directional(START.甲, START.乙, dirAt(t, b))

describe("偏导、梯度与链式法则 film: what it says is what it shows", () => {
  it("stands at (1, 1), where the bowl is 2 and the layers give 1, 1, 4, 2", () => {
    expect(FILM_NUMBERS.at).toEqual([1, 1])
    expect(START).toEqual({ 甲: 1, 乙: 1 })
    expect(layers(1, 1)).toEqual({ s: 1, t: 1, q: 4, f: 2 })
    expect(FILM_NUMBERS.q).toBe(4)
    expect(line("where").caption).toContain("收到的是 4，不是甲的 1")
  })

  it("the two partials are 0.5 and 1, said and shown, and the gradient is (0.5, 1)", () => {
    expect(FILM_NUMBERS.partials).toEqual({ 甲: "0.5", 乙: "1" })
    expect(line("two").caption).toContain("两个偏导是 0.5 和 1")
    expect(line("grad").caption).toContain("(0.5, 1)")
    expect(gradient(1, 1).v).toEqual([0.5, 1])
  })

  it("the steepest slope is the gradient's length, about 1.12, and the direction lands on it when the narration says so", () => {
    expect(FILM_NUMBERS.gradLen).toBe("1.12")
    expect(line("max").caption).toContain("约 1.12")
    expect(slopeAt(b.val)).toBeCloseTo(gradient(1, 1).len, 9)
    expect(slopeAt(b.len)).toBeCloseTo(gradient(1, 1).len, 9)
    // it starts along 甲: the slope there is 甲's partial
    expect(dirAt(b.anyDir, b)).toBe(0)
    expect(slopeAt(b.anyDir)).toBeCloseTo(0.5, 12)
  })

  it("square to the gradient the slope is 0, against it −1.12", () => {
    expect(line("perp").caption).toContain("斜率是 0")
    expect(Math.abs(slopeAt(b.zero))).toBeLessThan(1e-9)
    expect(Math.abs(slopeAt(b.contour))).toBeLessThan(1e-9)
    expect(slopeAt(b.down)).toBeCloseTo(-gradient(1, 1).len, 9)
  })

  it("the chain: ×2, ×1, ×0.25 for 甲, 2 × 1 × 0.25 = 0.5; ×2, ×2, ×0.25 for 乙, = 1", () => {
    expect(FILM_NUMBERS.slopes).toEqual({ 甲: 2, 乙: 2, s: 1, t: 2, root: 0.25 })
    expect(line("nudge").text).toContain("约两倍")
    expect(line("pass").text).toContain("约四分之一")
    expect(FILM_NUMBERS.products.甲).toBe("2 × 1 × 0.25 = 0.5")
    expect(line("product").caption).toContain(FILM_NUMBERS.products.甲)
    expect(FILM_NUMBERS.products.乙).toBe("2 × 2 × 0.25 = 1")
    expect(line("yi").caption).toContain("平方，斜率 2；乘 2 再加起来，斜率 2；开根号，还是 0.25")
    expect(line("yOneLine").caption).toContain("乘出来是 1")
    // and the chain rule's product is the slope of chapter 1's cut
    const P = partials(1, 1)
    expect(P.d甲).toBe(0.5)
    expect(P.d乙).toBe(1)
  })

  it("the slip: the root's slope at 甲's 1 would be 0.5, not the 0.25 at the 4 it receives", () => {
    expect(FILM_NUMBERS.wrongRoot).toBe("0.5")
    expect(partials(1, 1).开根号).toBe(0.25)
  })

  it("twenty layers of 0.5 multiply to under a millionth, of 2 to over a million", () => {
    expect(FILM_NUMBERS.long.n).toBe(20)
    expect(LONG.n).toBe(20)
    expect(FILM_NUMBERS.long.small).toBeLessThan(1e-6)
    expect(FILM_NUMBERS.long.big).toBeGreaterThan(1e6)
    expect(line("long").caption).toContain("每层的斜率都是 0.5，20 层乘出来不到百万分之一；都是 2，就超过 100 万")
  })

  it("the check: a nudge of 0.001 on 甲 changes f by about 0.0005002, ÷ 0.001 ≈ 0.5002, about the 0.5 multiplied out", () => {
    expect(NUDGE).toBe(0.001)
    expect(line("check").text).toContain("千分之一")
    expect(FILM_NUMBERS.nudge).toEqual({ h: 0.001, f0: "2", f1: "2.0005002", df: "0.0005002", measured: "0.5002" })
    expect(nudge(1, 1, NUDGE).量甲).toBeCloseTo(0.5, 3)
    expect(line("checked").caption).toContain("约是 0.5")
  })

  it("while one knob turns, the other stays put: the bowl's point moves along one direction only", () => {
    for (let t = b.onlyJia; t < b.curve; t += 0.25) expect(Math.abs(wiggle(t, b).db)).toBe(0)
    for (let t = b.onlyYi; t < b.cut2; t += 0.25) expect(Math.abs(wiggle(t, b).da)).toBe(0)
    expect(wiggle(b.onlyJia + 1, b).da).not.toBe(0)
  })

  it("names the experiments the way the page does, and keeps the guess's answer off screen", () => {
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo3").text).toContain(LAB2)
    expect(LAB1).toBe("往哪个方向最陡")
    expect(LAB2).toBe("一层一层乘出偏导")
    // the step-through's steps, in the order the narration lists them
    expect(STEPS.map((s) => s.title)).toEqual(["正着算一遍", "每一层的斜率", "甲那条路：斜率相乘", "乙那条路：斜率相乘", "排成梯度", "拧一点点，核对"])
    // the guess before the step-through moves 乙 to 2: the film never stands there, never says 10, 0.158 or 0.316
    expect(PREDICT_TO).toEqual({ 甲: 1, 乙: 2 })
    expect(all).not.toMatch(/0\.316|0\.32|0\.158|零点三|收到的是十/)
    // the quiz's chain is ten layers; the film's is twenty
    expect(QUIZ_CHAIN.n).not.toBe(LONG.n)
    expect(all).not.toMatch(/(?<!二)十层|(?<!\d)10 层|1024/)
  })

  it("the poster is the chain multiplied out, chapter 3", () => {
    expect(film.poster).toBeGreaterThan(b.half2)
    expect(film.poster).toBeLessThan(b.rule)
  })
})
