/**
 * The numbers the 计算图 film shows and says, against the lesson's engine run (src/widgets/training/autograd.ts): the
 * film draws every value, local derivative and gradient from the same run as the step-through, and these are the ones
 * the narration names. Also: the film never shows the e × e graph (the prediction before the step-through asks
 * about it).
 */
import { describe, expect, it } from "vitest"
import { agValue } from "@/widgets/training/AgNumbers"
import { NEURON, runAutograd } from "@/widgets/training/autograd"
import { FORWARD_STEPS, BACKWARD_STEPS, LAB_TITLE as LAB1, SQUARE_LABEL } from "@/widgets/training/GraphStepLab"
import { LAB_TITLE as LAB2 } from "@/widgets/training/AutogradNudgeLab"
import { FILM_NUMBERS, OTHER, film, zAt } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text + ("caption" in l && l.caption ? l.caption : "")).join("")

describe("计算图 film: the numbers on screen are the engine's", () => {
  it("draws the step-through's neuron, written as e² (the film never shows e × e)", () => {
    expect(FILM_NUMBERS.point).toEqual(NEURON)
    expect(FILM_NUMBERS.square).toBe("pow")
    expect(FILM_NUMBERS.values).toEqual({ wx: 1, z: 0.5, yhat: agValue("yhat"), e: agValue("e"), L: agValue("L") })
    // the prediction's answer is not in the narration or captions
    expect(all).not.toMatch(/e\s*[×x]\s*e|乘以自己|一半/)
  })

  it("the local derivatives the rules give: 1 for an add, the other input for ×, 1 − ŷ² for tanh, 2e for the square", () => {
    const l = FILM_NUMBERS.locals
    expect(l.wxW).toBe(String(NEURON.x))
    expect(l.wxX).toBe(String(NEURON.w))
    expect(l.z).toEqual([1, 1])
    expect(l.e).toEqual([1, 1])
    expect(l.tanh).toBe(agValue("tanhLocal"))
    expect(l.L).toBe(agValue("twoE"))
    expect(FILM_NUMBERS.yhatSq).toBe("0.214")
    expect(line("addRule").text).toContain("都是一")
    expect(line("mulRule").text).toContain("另一个输入的值")
    expect(line("tanhRule").caption).toContain("1 减去输出的平方")
    expect(line("powRule").text).toContain("两倍的输入")
  })

  it("the backward pass starts at 1 and reaches w with −1.692, as the narration says", () => {
    expect(FILM_NUMBERS.grads.L).toBe(1)
    expect(line("start").text).toContain("是一")
    expect(FILM_NUMBERS.grads.w).toBe("−1.692")
    expect(agValue("gradW")).toBe("−1.692")
    expect(line("reach").text).toContain("负一点六九二")
    expect(line("reach").caption).toContain("−1.692")
    // 负号说明，权重往大挪一点，损失会变小
    expect(runAutograd().node.w.grad).toBeLessThan(0)
    expect(line("mean").text).toContain("权重往大挪一点，损失会变小")
  })

  it("the fork: y = a + a at a = 3 gives a the gradient 2, two shares of 1", () => {
    expect(FILM_NUMBERS.fork.a).toBe(3)
    expect(FILM_NUMBERS.fork.sends).toEqual([1, 1])
    expect(FILM_NUMBERS.fork.grad).toBe(2)
    expect(line("twice").caption).toContain("a 是 3")
    expect(line("sum").caption).toContain("梯度是 2")
  })

  it("换一组数: the other point changes every value and the gradient of w", () => {
    expect(OTHER.w).toBe(NEURON.w)
    expect(OTHER.b).toBe(NEURON.b)
    const v = FILM_NUMBERS.other.values
    for (const k of ["wx", "z", "yhat", "e", "L"] as const) expect(v[k]).not.toBe(String(FILM_NUMBERS.values[k]))
    expect(FILM_NUMBERS.other.w).not.toBe(FILM_NUMBERS.grads.w)
    expect(Object.values(v).join(" ")).not.toMatch(/NaN|Infinity/)
  })

  it("z goes over to be the fork's + and comes home before 换一组数", () => {
    const b = film.timing.beats
    expect(zAt(b.twice, b).x).toBeCloseTo(zAt(0, b).x, 6)
    expect(zAt(b.gradTwo, b).k).toBeGreaterThan(1.2)
    expect(zAt(b.newSet, b).x).toBeCloseTo(zAt(0, b).x, 6)
  })

  it("the closing card names the experiments and the control as the page does", () => {
    expect(line("todo1").text).toContain("前向五步")
    expect(line("todo1").text).toContain("反向五步")
    expect(FORWARD_STEPS).toBe(5)
    expect(BACKWARD_STEPS).toBe(5)
    expect(line("todo3").text).toContain(SQUARE_LABEL)
    expect(line("todo3").text).toContain(LAB2)
    expect(LAB1).toBe("一个神经元的计算图")
  })

  it("the poster is the graph with every gradient back", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.wValue)
    expect(film.poster).toBeLessThan(b.chainW)
  })
})
