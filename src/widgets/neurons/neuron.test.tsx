/**
 * neurons/neuron: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (neuron.ts), and the experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GateLab, LAB_TITLE as LAB1, legend, note as gateNote, steepness } from "./GateLab"
import { LAB_TITLE as LAB2, NeuronLab, note as cornerNote, outText, sumText } from "./NeuronLab"
import { neuronValue } from "./NeuronNumbers"
import {
  AND_B,
  AND_W,
  CORNERS,
  EXAMPLE_X,
  ONE,
  OR_B,
  SCALE,
  START2,
  THREE_GATES,
  XOR_BEST,
  cornerSum,
  bestOnSliders,
  boundary,
  dot,
  fire,
  footOfOrigin,
  gate,
  says,
  score,
  sigmoid,
  sigmoidWidth,
  sliderSettings,
  snap,
  threshold,
  weightedSum,
  zRange,
} from "./neuron"
import { f2, num, short, term } from "./neuron-format"
import { curvePath, frameOf, oneInput, type Frame } from "./neuron-plots"

afterEach(cleanup)

describe("the neuron: a weighted sum, then a gate", () => {
  it("the weighted sum is each input times its weight, added, plus the bias: a dot product plus one number", () => {
    expect(weightedSum([1, 1], [1, 0], -1.5)).toBe(-0.5)
    expect(weightedSum([2, -3], [0.5, 2], 1)).toBe(2 * 0.5 - 3 * 2 + 1)
    for (const x of CORNERS) expect(weightedSum(AND_W, x, AND_B)).toBe(dot(AND_W, x) + AND_B)
  })

  it("the three gates never go down, so for each of them 「output above its value at 0」 is 「weighted sum above 0」", () => {
    for (const g of THREE_GATES) {
      let prev = -Infinity
      for (let z = -8; z <= 8; z += 0.05) {
        const v = gate(g, z)
        expect(v).toBeGreaterThanOrEqual(prev)
        prev = v
        expect(v > gate(g, 0)).toBe(z > 1e-12)
        expect(says(z) === 1).toBe(z > 1e-12)
      }
    }
  })

  it("sigmoid is 1 / (1 + e^−z), never NaN however large the sum", () => {
    for (const z of [-3, -0.5, 0, 0.5, 3]) expect(sigmoid(z)).toBeCloseTo(1 / (1 + Math.exp(-z)), 12)
    for (const z of [-1e6, -800, 800, 1e6]) expect(Number.isFinite(sigmoid(z))).toBe(true)
    expect(sigmoid(-800)).toBe(0)
    expect(sigmoid(800)).toBe(1)
  })
})

describe("the numbers the text quotes", () => {
  it("the worked example and its three gates", () => {
    expect(neuronValue("andW")).toBe("(1, 1)")
    expect(neuronValue("andB")).toBe("−1.5")
    expect(neuronValue("exX")).toBe("(1, 0)")
    expect(neuronValue("exWork")).toBe("1 × 1 + 0 × 1 + (−1.5) = −0.5")
    expect(neuronValue("exZ")).toBe("−0.5")
    expect(neuronValue("exSig")).toBe("0.38")
    expect(fire(AND_W, AND_B, "step", EXAMPLE_X).out).toBe(0)
    expect(fire(AND_W, AND_B, "relu", EXAMPLE_X).out).toBe(0)
  })

  it("the scaling quiz: everything times 10, the line stays, (1, 1) goes from 0.62 to 0.99", () => {
    expect(SCALE).toBe(10)
    expect(neuronValue("scale")).toBe("10")
    expect(neuronValue("topX")).toBe("(1, 1)")
    expect(neuronValue("topZ")).toBe("0.5")
    expect(neuronValue("topZScaled")).toBe("5")
    expect(neuronValue("topSig")).toBe("0.62")
    expect(neuronValue("topSigScaled")).toBe("0.99")
    // the line, and every corner's answer, are the same
    const scaled = AND_W.map((w) => w * SCALE)
    const box = { x: [-0.6, 1.6] as [number, number], y: [-0.6, 1.6] as [number, number] }
    const a = boundary(AND_W, AND_B, box)!
    const c = boundary(scaled, AND_B * SCALE, box)!
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) expect(c[i][j]).toBeCloseTo(a[i][j], 12)
    for (const x of CORNERS) expect(says(weightedSum(scaled, x, AND_B * SCALE))).toBe(says(weightedSum(AND_W, x, AND_B)))
    // the step gate's output does not change at all
    for (const x of CORNERS) expect(fire(scaled, AND_B * SCALE, "step", x).out).toBe(fire(AND_W, AND_B, "step", x).out)
  })

  it("experiment one opens with weight 2, bias −2: the turn at x = 1, sigmoid 0.1 → 0.9 over 2.20", () => {
    expect(neuronValue("oneW")).toBe("2")
    expect(neuronValue("oneB")).toBe("−2")
    expect(neuronValue("oneX0")).toBe("1")
    expect(neuronValue("sigWidthZ")).toBe("4.39")
    expect(neuronValue("oneWidth")).toBe("2.20")
    // the width is where sigmoid is 0.1 and 0.9
    const w = ONE.start.w
    const b = ONE.start.b
    const x0 = threshold(w, b)!
    const half = sigmoidWidth(w)! / 2
    expect(sigmoid(w * (x0 - half) + b)).toBeCloseTo(0.1, 12)
    expect(sigmoid(w * (x0 + half) + b)).toBeCloseTo(0.9, 12)
  })

  it("异或: no slider setting gets all four corners; three is the most (and 与, 或 get four)", () => {
    expect(XOR_BEST).toBe(3)
    expect(bestOnSliders("xor")).toBe(XOR_BEST)
    expect(bestOnSliders("and")).toBe(4)
    expect(bestOnSliders("or")).toBe(4)
    expect(neuronValue("xorBest")).toBe("3")
    // 或's cut gets three of 异或: only (1, 1) wrong
    expect(score(AND_W, OR_B, "xor")).toBe(3)
    // the settings tried are the slider's: 61 values each
    let n = 0
    for (const _ of sliderSettings()) n++
    expect(n).toBe(61 ** 3)
  })

  it("experiment two opens on 与 with 或's settings: two corners right", () => {
    expect(START2.target).toBe("and")
    expect(score(START2.w, START2.b, "and")).toBe(2)
    expect(neuronValue("startScore")).toBe("2")
    expect(neuronValue("orB")).toBe("−0.5")
    expect(cornerNote(START2.w, START2.b, "and").text).toBe("判对 2 个：(0, 1)、(1, 0) 在判 1 的一边，目标是 0。")
  })

  it("throws on a number that does not exist, so a typo in the MDX fails here", () => {
    expect(() => neuronValue("nope")).toThrow()
  })
})

describe("the plane's geometry", () => {
  const box = { x: [-0.6, 1.6] as [number, number], y: [-0.6, 1.6] as [number, number] }
  it("the line has weighted sum 0 at both ends and is square to the weights", () => {
    for (const { w, b } of [
      { w: [1, 1], b: -1.5 },
      { w: [2.3, -0.7], b: 0.4 },
      { w: [0, 1.2], b: -0.6 },
      { w: [-1.1, 0], b: 0.5 },
    ]) {
      const seg = boundary(w, b, box)!
      for (const p of seg) expect(weightedSum(w, p, b)).toBeCloseTo(0, 9)
      expect(dot(w, [seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]])).toBeCloseTo(0, 9)
      // the foot of the origin is on it, |b| / |w| from the origin
      const f = footOfOrigin(w, b)!
      expect(weightedSum(w, f, b)).toBeCloseTo(0, 12)
      expect(Math.hypot(f[0], f[1])).toBeCloseTo(Math.abs(b) / Math.hypot(w[0], w[1]), 12)
    }
  })

  it("no line when both weights are 0, or when the line misses the box", () => {
    expect(boundary([0, 0], 1, box)).toBeNull()
    expect(footOfOrigin([0, 0], 1)).toBeNull()
    expect(boundary([1, 1], -10, box)).toBeNull()
  })

  it("the weighted sum's range over the box is at two of its corners", () => {
    expect(zRange([1, 1], -1.5, box)).toEqual([-2.7, 1.7].map((v) => expect.closeTo(v, 12)))
  })
})

describe("the plain-words notes", () => {
  it("experiment one: the turn and the gate", () => {
    expect(gateNote("sigmoid", 2, -2).text).toBe("门槛在 x = 1，sigmoid 在那里输出正好 0.5。门槛右边，输出过半。权重离 0 越远，过渡越窄。")
    expect(gateNote("step", -2, 1).text).toContain("门槛左边，加权求和为正，阶跃门输出 1")
    expect(gateNote("relu", 0, 1).tone).toBe("warn")
    expect(gateNote("none", 1, 1).text).toContain("ŷ = wx + b")
    expect(gateNote("sigmoid", 0.1, 4).text).toContain("门槛在画面左边之外")
    expect(steepness("sigmoid", 2)).toBe("从 0.1 到 0.9，x 要走 2.20")
    expect(steepness("relu", -2)).toBe("x 每小 1，输出大 2")
    expect(steepness("step", 3)).toBe("在门槛处一下子跳过去")
    expect(steepness("none", 0)).toBe("权重是 0：输出处处一样")
  })

  it("experiment two: right, wrong, 异或's three, and no line", () => {
    expect(cornerNote(AND_W, AND_B, "and").tone).toBe("good")
    expect(cornerNote(AND_W, OR_B, "xor").text).toContain("判对 3 个")
    expect(cornerNote([0, 0], 1, "or").tone).toBe("warn")
    expect(cornerNote([-1, -1], 0.5, "or").text).toBe("判对 0 个：(0, 0) 在判 1 的一边，目标是 0；(0, 1)、(1, 0)、(1, 1) 在判 0 的一边，目标是 1。")
    expect(sumText(AND_W, OR_B)).toBe("1 × x₁ + 1 × x₂ + (−0.5)")
  })
})

describe("formatting", () => {
  it("numbers as the page writes them", () => {
    expect(num(-1.5)).toBe("−1.5")
    expect(num(-0)).toBe("0")
    expect(num(0.1 + 0.2)).toBe("0.3")
    expect(term(-0.5)).toBe("(−0.5)")
    expect(f2(0.3775)).toBe("0.38")
    expect(short(1)).toBe("1")
    expect(short(-0.5)).toBe("−0.5")
    expect(short(2 / 3)).toBe("0.67")
    expect(snap(0.30000000000000004)).toBe(0.3)
    expect(snap(-0.04)).toBe(0)
  })
})

describe("the experiments, every control to both ends", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it(`${LAB1}: two sliders to both ends, every gate`, () => {
    const { container } = render(<GateLab />)
    expect(container.textContent).toContain(LAB1)
    expect(container.textContent).toContain("从 0.1 到 0.9，x 要走 2.20")
    for (const label of ["不过门", "阶跃", "sigmoid", "ReLU"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const s of sliders())
        for (const v of [s.min, s.max, "0"]) {
          push(s, v)
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
    // weight 0: no turn
    for (const s of sliders()) push(s, "0")
    expect(container.textContent).toContain("权重是 0")
  })

  it(`${LAB2}: three sliders to both ends, every gate and target`, () => {
    const { container } = render(<NeuronLab />)
    expect(container.textContent).toContain(LAB2)
    expect(container.textContent).toContain("2 / 4")
    for (const target of ["与", "或", "异或"]) {
      fireEvent.click(screen.getByRole("radio", { name: target }))
      for (const g of ["阶跃", "sigmoid", "ReLU"]) {
        fireEvent.click(screen.getByRole("radio", { name: g }))
        for (const s of sliders())
          for (const v of [s.min, s.max, "0"]) {
            push(s, v)
            expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
          }
      }
    }
    // both weights 0: no line, and the note says so
    for (const s of sliders()) push(s, "0")
    expect(container.textContent).toContain("没有分界线")
  })

  it(`${LAB2}: 与 by the film's numbers gets all four, whatever the gate`, () => {
    const { container } = render(<NeuronLab />)
    const [, , bias] = sliders()
    push(bias, String(AND_B))
    for (const g of ["阶跃", "sigmoid", "ReLU"]) {
      fireEvent.click(screen.getByRole("radio", { name: g }))
      expect(container.textContent).toContain("4 / 4")
    }
  })
})

describe("edge cases the review found", () => {
  it("a weighted sum that is 0 on paper is 0 in the table, the gate and the verdict (weights 0.1, 0.2, bias −0.3 at (1, 1))", () => {
    const f = fire([0.1, 0.2], -0.3, "sigmoid", [1, 1])
    expect(f.z).toBe(0)
    expect(f.out).toBe(0.5)
    expect(f.says).toBe(0)
  })

  it("on the slider grid, every corner's verdict agrees with the gate's own reading: sigmoid at or under a half is judged 0", () => {
    let wrong = 0
    for (const { w, b } of sliderSettings())
      for (const x of CORNERS) {
        const f = fire(w, b, "sigmoid", x)
        if ((f.out > 0.5 ? 1 : 0) !== f.says) wrong++
      }
    expect(wrong).toBe(0)
  })

  it("a threshold that is not on the slider grid is written approximately, never as an exact equality", () => {
    expect(gateNote("step", 3, -1).text).toContain("x ≈ 0.33")
    expect(gateNote("step", 3, -1).text).not.toContain("x = 0.33")
    expect(gateNote("relu", 0, 0).text).toContain("没有唯一的门槛")
  })

  it("the legend says what is drawn", () => {
    expect(legend("none", 1, 0)).toContain("实线是加权求和，也是输出")
    expect(legend("sigmoid", 1, 0)).toContain("虚线是加权求和，实线是门的输出")
    expect(legend("sigmoid", 0.1, 4)).toContain("门槛在画面左边之外")
    expect(legend("none", 0, 4)).toContain("超出了范围")
    expect(legend("relu", 0, 0)).toContain("没有唯一的门槛")
  })

  it("a sigmoid reading is never printed as exactly 0 or 1", () => {
    expect(outText("sigmoid", 1 / (1 + Math.exp(9)))).toBe("<0.01")
    expect(outText("sigmoid", 1 / (1 + Math.exp(-9)))).toBe(">0.99")
    expect(outText("relu", 0)).toBe("0")
    expect(outText("sigmoid", 0.5)).toBe("0.5")
  })

  it("a corner pressed onto the line is called that, not 'on the 0 side'", () => {
    expect(cornerNote([1, 1], -1, "or").text).toContain("正压在线上")
  })

  it("the midpoint argument: the two 1-corners and the two 0-corners of 异或 share the midpoint (0.5, 0.5)", () => {
    for (const { w, b } of [{ w: [1, 1], b: -0.5 }, { w: [2, -1], b: 0.3 }]) {
      const z = (x: number[]) => weightedSum(w, x, b)
      expect((z([0, 1]) + z([1, 0])) / 2).toBeCloseTo(z([0.5, 0.5]), 12)
      expect((z([0, 0]) + z([1, 1])) / 2).toBeCloseTo(z([0.5, 0.5]), 12)
    }
  })

  it("the general weighted sum is plain arithmetic: a tiny positive sum is not cut to 0; only the corners of the sliders are done in whole tenths", () => {
    expect(weightedSum([1, 0], [5e-10, 0], 0)).toBe(5e-10)
    expect(cornerSum([0.1, 0.2], [1, 1], -0.3)).toBe(0)
    expect(cornerSum(AND_W, [1, 0], AND_B)).toBe(-0.5)
    for (const { w, b } of sliderSettings()) for (const x of CORNERS) expect(cornerSum(w, x, b)).toBeCloseTo(dot(w, x) + b, 9)
}, 60_000)

  it("the step's curve lifts the pen at the jump, also when a sample sits exactly on the threshold", () => {
    const F: Frame = { x: [-3, 3], y: [-1.5, 2.5], ux: 56, uy: 40, pad: { l: 26, r: 12, t: 14, b: 24 } }
    const m = frameOf(F)
    for (const [w, b] of [[2, -2], [-2, 2], [1, 0], [-1, 0], [3, -1], [0.5, -1]]) {
      const x0 = threshold(w, b)!
      const d = curvePath(F, m, oneInput("step", w, b), x0)
      const runs = (d.match(/M/g) ?? []).length
      expect(runs).toBe(2)
    }
    // a vertical stretch would show as an L whose x is the same as the previous point's x and whose y differs by the jump
    const d = curvePath(F, m, oneInput("step", 2, -2), 1)
    const pts = [...d.matchAll(/([ML])([\d.-]+) ([\d.-]+)/g)].map((p) => ({ c: p[1], x: Number(p[2]), y: Number(p[3]) }))
    for (let i = 1; i < pts.length; i++) if (pts[i].c === "L") expect(Math.abs(pts[i].y - pts[i - 1].y)).toBeLessThan(m.sy(0) - m.sy(1) - 1)
  })

  it("the legend names only lines that are in the picture", () => {
    expect(legend("step", 0, 4)).toContain("实线是门的输出")
    expect(legend("step", 0, 4)).not.toContain("虚线是加权求和，")
    expect(legend("step", 0, 4)).toContain("加权求和的虚线在画面的上方或下方")
    expect(legend("none", 0, 4)).not.toContain("实线是加权求和，也是输出")
    expect(legend("relu", 0, -4)).toContain("加权求和的虚线在画面的上方或下方")
  })
})
