/**
 * The numbers the 一个神经元在算什么 film shows and says, against the lesson's own functions
 * (src/widgets/neurons/neuron.ts): the film draws every number from them, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { AND_B, AND_W, CORNERS, EXAMPLE_X, OR_B, boundary, dot, gate, says, score, weightedSum } from "@/widgets/neurons/neuron"
import { LAB_TITLE as LAB1 } from "@/widgets/neurons/GateLab"
import { LAB_TITLE as LAB2 } from "@/widgets/neurons/NeuronLab"
import { f2 } from "@/widgets/neurons/neuron-format"
import { neuronValue } from "@/widgets/neurons/NeuronNumbers"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const allText = script.lines.map((l) => `${l.text} ${"caption" in l ? l.caption : ""}`).join(" ")

describe("一个神经元在算什么 film: the numbers on screen are the lesson's", () => {
  it("the worked example: weights 1 and 1, bias −1.5, input (1, 0) → −0.5", () => {
    expect(FILM_NUMBERS.w).toEqual([1, 1])
    expect(FILM_NUMBERS.b).toBe(-1.5)
    expect(FILM_NUMBERS.x).toEqual([1, 0])
    expect(weightedSum(AND_W, EXAMPLE_X, AND_B)).toBe(-0.5)
    expect(FILM_NUMBERS.z).toBe(-0.5)
    expect(line("example").caption).toContain("1 × 1 + 0 × 1 + (−1.5) = −0.5")
    expect(neuronValue("exWork")).toBe("1 × 1 + 0 × 1 + (−1.5) = −0.5")
    expect(line("example").text).toContain("两个权重都是一，偏置是负一点五")
    expect(line("example").text).toContain("结果是负零点五")
  })

  it("the weighted sum is the dot product of inputs and weights plus the bias", () => {
    for (const x of CORNERS) expect(weightedSum(AND_W, x, AND_B)).toBe(dot(AND_W, x) + AND_B)
  })

  it("−0.5 through the three gates: 0, about 0.38, 0", () => {
    expect(gate("step", -0.5)).toBe(0)
    expect(gate("sigmoid", -0.5)).toBeCloseTo(0.3775, 4)
    expect(gate("relu", -0.5)).toBe(0)
    expect(FILM_NUMBERS.at).toEqual({ step: "0", sigmoid: "0.38", relu: "0" })
    expect(line("three").caption).toContain("过阶跃是 0，过 sigmoid 约是 0.38，过 ReLU 还是 0")
    expect(neuronValue("exSig")).toBe("0.38")
  })

  it("the gates as the narration describes them", () => {
    // 阶跃: above 0 → 1, else 0
    expect(gate("step", 0.01)).toBe(1)
    expect(gate("step", 0)).toBe(0)
    expect(gate("step", -3)).toBe(0)
    // sigmoid: between 0 and 1, a half at 0
    expect(gate("sigmoid", 0)).toBe(0.5)
    for (const z of [-30, -3, -0.5, 0.5, 3, 30]) {
      expect(gate("sigmoid", z)).toBeGreaterThanOrEqual(0)
      expect(gate("sigmoid", z)).toBeLessThanOrEqual(1)
    }
    expect(gate("sigmoid", -1000)).toBe(0)
    expect(gate("sigmoid", 1000)).toBe(1)
    // ReLU: negatives to 0, positives unchanged
    expect(gate("relu", -2)).toBe(0)
    expect(gate("relu", 1.7)).toBe(1.7)
  })

  it("(1, 0) and (0, 1) have the same weighted sum, so every gate gives them the same output", () => {
    expect(FILM_NUMBERS.pairs).toEqual([-0.5, -0.5])
    for (const g of ["step", "sigmoid", "relu"] as const) expect(gate(g, FILM_NUMBERS.pairs[0])).toBe(gate(g, FILM_NUMBERS.pairs[1]))
  })

  it("the four corners' weighted sums on the plane", () => {
    expect(FILM_NUMBERS.corners).toEqual([-1.5, -0.5, -0.5, 0.5])
  })

  it("along the line the weighted sum stays 0, and a step along it has dot product 0 with the weights", () => {
    const box = { x: [-0.5, 1.5] as [number, number], y: [-0.5, 1.5] as [number, number] }
    for (const [w, b] of [
      [AND_W, AND_B],
      [[1.6, 0.45], AND_B],
      [AND_W, -0.8],
      [AND_W, OR_B],
    ] as [number[], number][]) {
      const seg = boundary(w, b, box)!
      expect(seg).not.toBeNull()
      for (const p of seg) expect(weightedSum(w, p, b)).toBeCloseTo(0, 9)
      const step = [seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]]
      expect(dot(w, step)).toBeCloseTo(0, 9)
    }
  })

  it("与 with bias −1.5 and 或 with bias −0.5: all four corners right; the cut for 与 takes off the top-right corner", () => {
    expect(FILM_NUMBERS.and).toBe(4)
    expect(FILM_NUMBERS.or).toBe(4)
    expect(score(AND_W, AND_B, "and")).toBe(4)
    expect(score(AND_W, OR_B, "or")).toBe(4)
    // 与: only (1, 1) is on the weighted sum > 0 side
    expect(CORNERS.map((x) => says(weightedSum(AND_W, x, AND_B)))).toEqual([0, 0, 0, 1])
    // 或: the bias moved up, the line moved towards (0, 0): only (0, 0) left on the other side
    expect(OR_B).toBeGreaterThan(AND_B)
    expect(CORNERS.map((x) => says(weightedSum(AND_W, x, OR_B)))).toEqual([0, 1, 1, 1])
  })

  it("the two points drawn as 'really 0' are on the line and are not corners; the step along it is (−1, 1)", () => {
    for (const q of [
      [0.5, 1],
      [1, 0.5],
    ]) {
      expect(weightedSum(AND_W, q, AND_B)).toBe(0)
      expect(CORNERS.some((c) => c[0] === q[0] && c[1] === q[1])).toBe(false)
    }
    expect(dot(AND_W, [-0.5, 0.5])).toBe(0)
    expect(line("perp").text).toContain("往左零点五，往上零点五")
  })

  it("the top-right corner through a sigmoid: 0.5 → 0.62 → judged 1, the target's 1", () => {
    const z = weightedSum(AND_W, CORNERS[3], AND_B)
    expect(z).toBe(0.5)
    expect(f2(gate("sigmoid", z))).toBe("0.62")
    expect(says(z)).toBe(1)
    expect(line("judge").caption).toContain("约 0.62")
  })

  it("the weights are held at (1, 1) while the bias moves, and both are back before it", () => {
    const b = film.timing.beats
    expect(b.turnB - 1.2 + 0.7).toBeLessThan(b.turnB)
    expect(b.turnW - 0.1 + 0.8).toBeLessThan(b.turnB - 1.2)
  })

  it("the closing card names the experiments as the page does", () => {
    expect(LAB1).toBe("一个输入，过一道门")
    expect(LAB2).toBe("一个神经元能分开什么")
  })

  it("the bias slide does not name 或 or put its targets on the corners (they are the answer to the guess)", () => {
    expect(line("or").text).not.toContain("或")
    expect(line("or").text).toContain("往左下平移")
  })

  it("does not give away the guess before experiment two: nothing on how many of 异或's corners one neuron gets", () => {
    expect(allText).not.toMatch(/3 个|三个角|分不开异或|异或.{0,6}(分不开|做不到|不行)/)
    expect(line("todo2").text).toContain("异或")
  })

  it("the poster is the tilted plane with the sigmoid slope", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.slope + 0.8)
    expect(film.poster).toBeLessThan(b.fold)
  })
})
