/**
 * The numbers the 反向传播 film shows and says, against the lesson's network (src/widgets/training/backprop.ts):
 * the film draws every value and partial from runBackprop(FILM_EXAMPLE), and these are the ones the narration
 * names. Also: the film's example has no shut neuron (a shut neuron is the experiment's predict question), and the
 * narration does not answer that question.
 */
import { describe, expect, it } from "vitest"
import { EXAMPLE, FILM_EXAMPLE, forkShares, runBackprop, zeroParams } from "@/widgets/training/backprop"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const run = runBackprop(FILM_EXAMPLE)

describe("反向传播 film: the numbers on screen are the network's", () => {
  it("输入 −1.2，答案 1，预测 0.23，损失 0.59 (and (0.23 − 1)² rounds to the same 0.59)", () => {
    expect(FILM_NUMBERS.x).toBe("−1.2")
    expect(FILM_NUMBERS.y).toBe("1")
    expect(FILM_NUMBERS.yhat).toBe("0.23")
    expect(FILM_NUMBERS.loss).toBe("0.59")
    expect(FILM_NUMBERS.lossCheck).toBe("0.59")
    const c = line("wrong").caption
    for (const s of ["−1.2", "正确答案是 1", "0.23", "0.59"]) expect(c).toContain(s)
  })

  it("13 个参数，一个一个拧算 14 遍；100 万个算 1,000,001 遍", () => {
    expect(FILM_NUMBERS.params).toBe(13)
    expect(FILM_NUMBERS.passes).toBe(14)
    expect(FILM_NUMBERS.million).toBe("1,000,001")
    expect(line("knobs").text).toContain("十三个参数")
    expect(line("naive").caption).toContain("13 个参数")
    expect(line("naive").caption).toContain("14 遍")
    expect(line("naive").caption).toContain("1,000,001 遍")
  })

  it("the exit: 2 × (0.23 − 1) ≈ −1.54", () => {
    expect(FILM_NUMBERS.exit).toBe("−1.54")
    expect(Number((2 * (0.23 - 1)).toFixed(2))).toBe(-1.54)
    expect(line("start").caption).toContain("−1.54")
  })

  it("one step back to g₂: −1.54 × 0.39 ≈ −0.60, and g₁ gets −1.54 × (−0.78) ≈ 1.20", () => {
    expect(FILM_NUMBERS.w2).toBe("0.39")
    expect(FILM_NUMBERS.g2).toBe("−0.60")
    expect((-1.54 * 0.39).toFixed(2)).toBe("-0.60")
    expect(FILM_NUMBERS.g1).toBe("1.20")
    expect((-1.54 * -0.78).toFixed(2)).toBe("1.20")
  })

  it("the close-up of g₂: every product on screen rounds to the result it shows", () => {
    const C = FILM_NUMBERS.closeUp
    const n = (s: string) => Number(s.replace("−", "-"))
    expect(C.z).toBe("−0.60")
    for (const [a, b, r] of [
      [C.z, C.h1, C.v21],
      [C.z, C.h2, C.v22],
      [C.z, C.pv21, C.toH1],
      [C.z, C.pv22, C.toH2],
    ])
      expect((n(a) * n(b)).toFixed(2), `${a} × ${b}`).toBe(n(r).toFixed(2))
    expect(C.d2).toBe(C.z)
    // and g₂ is open: the slope the film says is 1
    expect(FILM_NUMBERS.zR.g2).toBeGreaterThan(0)
  })

  it("the fork at h₁: 0.36 + (−0.52) = −0.16, the −0.52 being the close-up's 「给 h₁」", () => {
    expect(FILM_NUMBERS.fork).toEqual({ fromG1: "0.36", fromG2: "−0.52", sum: "−0.16", v11: "0.30" })
    expect(FILM_NUMBERS.closeUp.toH1).toBe("−0.52")
    expect((1.2 * 0.3).toFixed(2)).toBe("0.36")
    expect(line("sum").caption).toContain("0.36 + (−0.52) = −0.16")
    const k = forkShares(run, 1)
    expect(k.sum).toBeCloseTo(run.grads.out.h1, 6)
  })

  it("one step at 0.1: 损失 0.59 → 0.0076, under 0.01", () => {
    expect(FILM_NUMBERS.lr).toBe("0.1")
    expect(FILM_NUMBERS.lossAfter).toBe("0.0076")
    expect(Number(FILM_NUMBERS.lossAfter)).toBeLessThan(0.01)
    expect(line("step").caption).toContain("0.1")
    expect(line("step").caption).toContain("0.59")
    expect(line("step").caption).toContain("0.01 以下")
  })

  it("the 13 partials in the list are the backward pass's", () => {
    expect(FILM_NUMBERS.partials.length).toBe(13)
    for (const p of FILM_NUMBERS.partials) expect(p.v).toBe(Number(run.grads.params[p.id as keyof typeof run.grads.params].toFixed(2)).toFixed(2).replace("-", "−"))
  })
})

describe("反向传播 film: it doesn't answer the experiment's predict question", () => {
  it("the film's example has every neuron open; the experiment's has h₂ shut", () => {
    expect(zeroParams(run)).toEqual([])
    for (const z of Object.values(run.forward.z)) expect(z).toBeGreaterThan(0)
    expect(FILM_EXAMPLE.x).not.toBe(EXAMPLE.x)
    expect(runBackprop(EXAMPLE).forward.z.h2).toBeLessThan(0)
  })

  it("the narration states the ReLU rule (it is what the bet needs) but never applies it to a neuron or a parameter", () => {
    const all = script.lines.map((l) => l.text).join("")
    expect(line("relu").text).toContain("小于零，输出和斜率都是零")
    for (const s of ["斜率是零", "斜率是 0", "关着", "关掉", "一点也传不", "分到零", "偏导是零", "a₂", "c₂", "v₁₂", "v₂₂"]) expect(all).not.toContain(s)
  })

  it("the shape of the new wording: 只估偏导才要 P + 1 遍，成本口径带限定", () => {
    expect(line("naive").text).toContain("用它给十三个参数都估出偏导")
    expect(line("cost").text).toContain("理论上的运算计数")
    expect(line("local").text).toContain("沿一条线")
  })

  it("the poster is the fork: the two shares meeting at h₁", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.m16)
    expect(film.poster).toBeLessThan(b.reuse)
  })
})
