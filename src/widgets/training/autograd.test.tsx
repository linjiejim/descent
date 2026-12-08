/**
 * training/autograd: the numbers the lesson text, the two experiments and the film quote, against the engine run that
 * computes them (autograd.ts), the engine's gradient against the calculus and against nudging, and the experiments
 * pushed through every step and to both ends of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { agValue } from "./AgNumbers"
import { NEURON, bestH, edgesInto, errorCurve, fork, lossAt, machineGrad, neuronLoss, nudged, relError, runAutograd, type NodeKey } from "./autograd"
import { ft, fv, pow10, sci } from "./format"
import { BACKWARD_STEPS, FORWARD_STEPS, GraphStepLab, STEP_COUNT, codeLinesAt, formulaAt, shownAt, stepsFor } from "./GraphStepLab"
import { AutogradNudgeLab, note as nudgeNote, sameDigits } from "./AutogradNudgeLab"
import { extractRegion } from "@/lab"
import scalarSource from "@/engine/scalar.ts?raw"
import autogradSource from "./autograd.ts?raw"

afterEach(cleanup)

const pow = runAutograd("pow")
const mul = runAutograd("mul")
const n = pow.node

describe("the neuron's forward pass: the numbers the film and the text say", () => {
  it("x = 2, w = 0.5, b = −0.5, y = 1: wx = 1, z = 0.5, ŷ = 0.462, e = −0.538, L = 0.289", () => {
    expect(NEURON).toEqual({ x: 2, w: 0.5, b: -0.5, y: 1 })
    expect(n.wx.data).toBe(1)
    expect(n.z.data).toBe(0.5)
    expect(fv(n.yhat.data)).toBe("0.462")
    expect(fv(n.e.data)).toBe("−0.538")
    expect(fv(n.L.data)).toBe("0.289")
    expect(n.yhat.data).toBeCloseTo(Math.tanh(0.5), 15)
    // tanh keeps the prediction between −1 and 1
    expect(Math.abs(n.yhat.data)).toBeLessThan(1)
  })

  it("the engine records the five steps in the order they ran, and their local derivatives on the edges", () => {
    expect(pow.forward).toEqual(["wx", "z", "yhat", "e", "L"])
    const local = (k: NodeKey) => edgesInto(pow, k).map((e) => [e.fromKey, fv(e.localGrad)])
    expect(local("wx")).toEqual([["w", "2"], ["x", "0.5"]]) // multiply: the other input's value
    expect(local("z")).toEqual([["wx", "1"], ["b", "1"]]) // add: 1 each
    expect(local("yhat")).toEqual([["z", "0.786"]]) // tanh: 1 − ŷ²
    expect(edgesInto(pow, "yhat")[0].localGrad).toBeCloseTo(1 - n.yhat.data ** 2, 15)
    expect(local("e")).toEqual([["yhat", "1"], ["negY", "1"]])
    expect(local("L")).toEqual([["e", "−1.076"]]) // square: 2e
    expect(edgesInto(pow, "L")[0].localGrad).toBeCloseTo(2 * n.e.data, 15)
  })
})

describe("the backward pass", () => {
  it("starts at 1 and walks back: e −1.076, ŷ −1.076, z −0.846, b −0.846, w −1.692, x −0.423", () => {
    expect(pow.backward.map((s) => pow.key[s.node])).toEqual(["L", "e", "yhat", "z", "wx"])
    expect(n.L.grad).toBe(1)
    expect([n.e, n.yhat, n.z, n.wx, n.b, n.w, n.x, n.negY].map((v) => fv(v.grad))).toEqual(["−1.076", "−1.076", "−0.846", "−0.846", "−0.846", "−1.692", "−0.423", "−1.076"])
  })

  it("w's gradient is the local derivatives along its one path multiplied together: 2e · 1 · (1 − ŷ²) · 1 · x", () => {
    const chain = 2 * n.e.data * 1 * (1 - n.yhat.data ** 2) * 1 * NEURON.x
    expect(n.w.grad).toBeCloseTo(chain, 14)
    // the numbers the Deeper writes out, rounded as shown, multiply to the shown result
    expect(Number(agValue("twoE").replace("−", "-")) * Number(agValue("tanhLocal")) * NEURON.x).toBeCloseTo(Number(agValue("gradW").replace("−", "-")), 2)
  })

  it("is the derivative: a centred difference agrees to eight figures for every leaf", () => {
    const h = 1e-6
    for (const k of ["w", "b", "x"] as const) {
      const up = lossAt({ ...NEURON, [k]: NEURON[k] + h })
      const down = lossAt({ ...NEURON, [k]: NEURON[k] - h })
      expect(Math.abs((up - down) / (2 * h) - n[k].grad) / Math.abs(n[k].grad)).toBeLessThan(1e-8)
    }
  })

  it("e × e gives every node the same gradient as e²: two shares of e, added", () => {
    const L = mul.backward[0]
    expect(L.sends.map((s) => mul.key[s.to])).toEqual(["e", "e"])
    for (const s of L.sends) expect(s.localGrad).toBe(mul.node.e.data)
    expect(mul.node.e.grad).toBe(2 * mul.node.e.data)
    for (const k of ["e", "yhat", "z", "wx", "b", "w", "x", "negY"] as NodeKey[]) expect(mul.node[k].grad).toBeCloseTo(pow.node[k].grad, 14)
    expect(agValue("gradEmul")).toBe(agValue("gradE"))
    // one share alone is half
    expect(fv(L.sends[0].amount)).toBe(agValue("e"))
  })

  it("the film's fork: y = a + a at a = 3 sends 1 down each edge, and a's gradient is 2, the slope of 2a", () => {
    const f = fork()
    expect(f.a).toBe(3)
    expect(f.y).toBe(6)
    expect(f.localGrads).toEqual([1, 1])
    expect(f.sends).toEqual([1, 1])
    expect(f.grad).toBe(2)
    expect(agValue("forkGrad")).toBe("2")
  })
})

describe("the step-through", () => {
  it("is five forward steps and five backward steps, for both ways of writing the square", () => {
    for (const run of [pow, mul]) {
      const steps = stepsFor(run)
      expect(steps.length).toBe(STEP_COUNT)
      expect(FORWARD_STEPS).toBe(5)
      expect(BACKWARD_STEPS).toBe(5)
      expect(steps.slice(0, 5).every((s) => s.title.startsWith("前向"))).toBe(true)
      expect(steps.slice(5).every((s) => s.title.startsWith("反向"))).toBe(true)
      for (const s of steps) expect(String(s.note)).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it("forward reveals one node a step; backward fills the gradients in back to front", () => {
    expect(shownAt(pow, 0).computed.has("wx")).toBe(true)
    expect(shownAt(pow, 0).computed.has("z")).toBe(false)
    expect(shownAt(pow, 4).grads.size).toBe(0)
    expect([...shownAt(pow, 5).grads.keys()].sort()).toEqual(["L", "e"])
    expect([...shownAt(pow, 9).grads.keys()].sort()).toEqual(["L", "b", "e", "negY", "w", "wx", "x", "yhat", "z"])
    expect(fv(shownAt(pow, 9).grads.get("w")!)).toBe("−1.692")
  })

  it("every formula's written-out product, rounded as shown, gives the number shown", () => {
    const num = (s: string) => Number(s.replace("−", "-").replace(/[()]/g, ""))
    // 1 − ŷ² written with ŷ² rounded: 1 − 0.214 = 0.786
    expect(formulaAt(pow, 2)).toContain("1 - 0.214 = ")
    expect(1 - num(fv(n.yhat.data ** 2))).toBeCloseTo(num(fv(1 - n.yhat.data ** 2)), 6)
    const products: [number, number, number][] = [
      [n.e.grad, edgesInto(pow, "yhat")[0].localGrad, n.z.grad],
      [n.wx.grad, NEURON.x, n.w.grad],
      [n.wx.grad, NEURON.w, n.x.grad],
      [2, n.e.data, 2 * n.e.data],
    ]
    for (const [a, b, c] of products) expect(Math.abs(num(fv(a)) * num(fv(b)) - num(fv(c)))).toBeLessThan(5e-4 + 1e-9)
    for (let s = 0; s < STEP_COUNT; s++) for (const run of [pow, mul]) expect(formulaAt(run, s)).not.toMatch(/NaN|undefined/)
    // e × e: two shares of the other input, added
    expect(formulaAt(mul, 5).split(`\\q{local}{${ft(mul.node.e.data).replace("−", "-")}}`).length - 1).toBe(2)
  })

  it("the code pane highlights the line that ran", () => {
    const neuron = extractRegion(autogradSource, "neuron-graph").lines
    const ops = extractRegion(scalarSource, "value-ops").lines
    const back = extractRegion(scalarSource, "value-backward").lines
    const fwd = ["const wx", "const z", "const yhat", "const e", "const L"]
    const opText = [`"*"`, `"+"`, `"tanh"`, `"+"`, `"pow"`]
    for (let s = 0; s < FORWARD_STEPS; s++) {
      const c = codeLinesAt(pow, s)
      expect(neuron[c.neuron[0] - 1]).toContain(fwd[s])
      expect(ops[c.ops[0] - 1]).toContain(opText[s])
    }
    expect(ops[codeLinesAt(mul, 4).ops[0] - 1]).toContain(`"*"`)
    for (let s = FORWARD_STEPS; s < STEP_COUNT; s++) {
      const c = codeLinesAt(pow, s)
      expect(c.backward.map((l) => back[l - 1]).some((l) => l.includes("+="))).toBe(true)
    }
    expect(back[codeLinesAt(pow, FORWARD_STEPS).backward[0] - 1]).toContain("this.grad = 1")
  })

  it("renders every step of both ways of writing the square without NaN, and lands on w's gradient", () => {
    const { container } = render(<GraphStepLab />)
    const next = () => fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    for (const form of ["e²", "e × e"]) {
      fireEvent.click(screen.getByRole("radio", { name: form }))
      fireEvent.click(screen.getByRole("button", { name: /第 1 步/ }))
      for (let s = 0; s < STEP_COUNT; s++) {
        expect(container.innerHTML, `${form} step ${s + 1}`).not.toMatch(/NaN|undefined|Infinity/)
        if (s < STEP_COUNT - 1) next()
      }
      expect(container.textContent).toContain("梯度 −1.692")
    }
  })
})

describe("the nudge check", () => {
  it("the estimate is the slope over [w, w + h]; it closes in on the engine's gradient, then drifts off again", () => {
    expect(nudged("w", 1e-3)).toBeCloseTo((lossAt({ ...NEURON, w: 0.501 }) - lossAt(NEURON)) / 1e-3, 10)
    for (const p of ["w", "b"] as const) {
      const curve = errorCurve(p)
      const best = bestH(p)
      expect(best.h).toBeGreaterThan(1e-10)
      expect(best.h).toBeLessThan(1e-6)
      expect(best.err).toBeLessThan(1e-7)
      expect(relError(p, 1e-1)).toBeGreaterThan(0.05)
      expect(relError(p, 1e-15)).toBeGreaterThan(1e-3)
      // bigger h: the error shrinks with h (truncation), decade by decade, down to 10⁻⁷
      for (let k = -1; k > -7; k--) expect(relError(p, 10 ** (k - 1))).toBeLessThan(relError(p, 10 ** k))
      expect(curve.every(([, e]) => Number.isFinite(e) && e > 0 && e < 1)).toBe(true)
    }
  })

  it("the text's numbers: 10⁻³ is off by 2.4 × 10⁻³, 10⁻⁸ is best with eight figures", () => {
    expect(agValue("h3")).toBe("10⁻³")
    expect(agValue("err3")).toBe(sci(relError("w", 1e-3)))
    expect(agValue("err3")).toBe("2.4 × 10⁻³")
    expect(agValue("bestK")).toBe(pow10(-8))
    expect(agValue("bestDigits")).toBe("8")
    expect(sameDigits(nudged("w", 1e-8), machineGrad("w"))).toBe(8)
    // counted on the printed readouts: −1.692066931 against −1.692066969, and for b at 10⁻⁹ −0.8460335210 against −0.8460334845
    expect(sameDigits(nudged("b", 1e-9), machineGrad("b"))).toBe(6)
  })

  it("the notes and the controls: no NaN at either end, for both parameters", () => {
    for (const p of ["w", "b"] as const) for (let k = -1; k >= -15; k--) expect(nudgeNote(p, k).text).not.toMatch(/NaN|undefined|Infinity/)
    const { container } = render(<AutogradNudgeLab />)
    const slider = container.querySelector<HTMLInputElement>("input[type=range]")!
    for (const p of ["w", "b"]) {
      fireEvent.click(screen.getByRole("radio", { name: p }))
      for (const v of [slider.min, slider.max, "-8"]) {
        fireEvent.change(slider, { target: { value: v } })
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
  })
})

describe("the quiz's numbers", () => {
  it("z's gradient −0.846: z up by 0.001 takes the loss down by about 0.000846", () => {
    expect(agValue("gradZ")).toBe("−0.846")
    expect(agValue("zDropLinear")).toBe("0.000846")
    const drop = Number(agValue("zDrop"))
    expect(Math.abs(drop - 0.000846)).toBeLessThan(5e-6)
    expect(agValue("zDrop")).toBe("0.000845")
    // moving b moves z by the same amount: the loss is the same function of z
    expect(neuronLoss({ ...NEURON, b: NEURON.b + 0.001 }, "pow").z.data).toBeCloseTo(n.z.data + 0.001, 12)
  })
})
