/**
 * attention/qkv: the shipped weights are what the training script makes, the model has learned the task, the
 * readable forward pass agrees with the engine's batched one, and the step-through's views show the same numbers.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { causalSelfAttention, linear, rng, tensor } from "@/engine"
import { generate } from "../../../scripts/data/attention/train-qkv"
import { engineLogits } from "../../../scripts/data/attention/qkv-train"
import weightsFile from "./qkv-weights.ts?raw"
import { STATS, THREE, TIED_KV, TIED_QKV } from "./qkv-weights"
import { answerOf, heldOut, inputsOf, runModel, sampleExample, shifts, targetIndex, tokensOf, type Example } from "./qkv-task"
import { TEST, scoreOnTests } from "./AttentionBars"
import { FIRST, fmt } from "./qkv-shared"
import { QkvStepThrough } from "./QkvStepThrough"
import { MAX_D, measure } from "./DotScaleLab"

afterEach(cleanup)

describe("the trained weights", () => {
  it("are what scripts/data/attention/train-qkv.ts makes, byte for byte", () => {
    expect(generate()).toBe(weightsFile)
  }, 240_000)

  it("solve the task on rows they never saw", () => {
    const s = scoreOnTests(THREE)
    expect(s.unseen.n).toBe(1000)
    expect(s.unseen.accuracy).toBeGreaterThanOrEqual(0.99)
    expect(s.heldOutPairs.accuracy).toBeGreaterThanOrEqual(0.99)
    expect(s.unseen.weightOnTarget).toBeGreaterThan(0.9)
    // the numbers the lesson prints come from the script; the page recomputes them live on the same rows
    expect(s.unseen.accuracy).toBeCloseTo(STATS.three.unseen.accuracy, 4)
    expect(s.unseen.weightOnTarget).toBeCloseTo(STATS.three.unseen.weightOnTarget, 3)
    expect(scoreOnTests(TIED_KV).unseen.accuracy).toBeCloseTo(STATS.tiedKv.unseen.accuracy, 4)
    expect(scoreOnTests(TIED_QKV).unseen.accuracy).toBeCloseTo(STATS.tiedQkv.unseen.accuracy, 4)
  })

  it("test rows are as the lesson says: held-out pairs are asked, and none of them is in the training stream", () => {
    for (const ex of TEST.heldOutPairs) expect(heldOut(ex.entries[targetIndex(ex)])).toBe(true)
    // training rows never contain a held-out pair (the sampler avoids them)
    const r = rng(3)
    for (let i = 0; i < 2000; i++) expect(sampleExample(r, 4, { avoidHeldOut: true }).entries.some(heldOut)).toBe(false)
  })

  it("divide the work: keys follow the name, values follow the digit", () => {
    const k = shifts(THREE, THREE.Wk)
    const v = shifts(THREE, THREE.Wv)
    expect(k.name).toBeGreaterThan(4 * k.digit)
    expect(v.digit).toBeGreaterThan(4 * v.name)
  })
})

describe("the readable forward pass", () => {
  it("gives the engine's numbers (fused linear + causalSelfAttention + readout) on the same weights", () => {
    const r = rng(11)
    const batch: Example[] = Array.from({ length: 64 }, () => sampleExample(r, 4))
    const fast = engineLogits(THREE, batch)
    batch.forEach((ex, b) => {
      const mine = runModel(THREE, ex)
      mine.logits.forEach((l, i) => expect(l).toBeCloseTo(fast[b][i], 3))
    })
  })

  it("gives the engine's scores and weights, position by position", () => {
    const ex = FIRST
    const xs = inputsOf(THREE, ex)
    const T = xs.length
    const d = xs[0].length
    const dk = THREE.Wq.length
    const qkv = linear(tensor(xs.flat(), [T, d]), tensor([...THREE.Wq, ...THREE.Wk, ...THREE.Wv].flat(), [3 * dk, d]), null)
    const fast = causalSelfAttention(qkv, 1, T, 1, true)
    const head = runModel(THREE, ex).head
    head.scores.forEach((s, j) => expect(s).toBeCloseTo(fast.scores![(T - 1) * T + j], 3))
    head.weights.forEach((w, j) => expect(w).toBeCloseTo(fast.att[(T - 1) * T + j], 5))
    head.out.forEach((o, i) => expect(o).toBeCloseTo(fast.y.data[(T - 1) * dk + i], 3))
  })

  it("answers the opening row: 甲3 乙7 丙1 丁5 问乙 → 7", () => {
    expect(tokensOf(FIRST).join(" ")).toBe("甲3 乙7 丙1 丁5 问乙")
    expect(runModel(THREE, FIRST).pred).toBe(answerOf(FIRST))
    expect(answerOf(FIRST)).toBe(7)
  })

  it("the 「把分工拆坏」 lab opens on a row the 「值借键」 change gets wrong, as most rows are", () => {
    const ex = { ...FIRST, ask: 2 }
    expect(runModel(THREE, ex).pred).toBe(answerOf(ex))
    expect(runModel(THREE, ex, { Wv: THREE.Wk }).pred).not.toBe(answerOf(ex))
    expect(scoreOnTests(THREE, { Wv: THREE.Wk }).unseen.accuracy).toBeLessThan(0.2)
  })

  it("changing the question changes no entry's key or value", () => {
    const a = runModel(THREE, FIRST).head
    const b = runModel(THREE, { ...FIRST, ask: 2 }).head
    for (let j = 0; j < FIRST.entries.length; j++) {
      expect(b.k[j]).toEqual(a.k[j])
      expect(b.v[j]).toEqual(a.v[j])
      expect(b.q[j]).toEqual(a.q[j])
    }
    expect(b.q[4]).not.toEqual(a.q[4])
  })
})

describe("<QkvStepThrough>", () => {
  const next = () => fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
  const pane = (name: string) => screen.getAllByRole("region", { name })[0]
  const marked = (root: Element, q: string) => [...root.querySelectorAll(`[data-q="${q}"]`)].map((e) => e.textContent ?? "")

  it("shows the same score and weight in the picture, the numbers and the formula", () => {
    render(<QkvStepThrough />)
    const run = runModel(THREE, FIRST)
    const t = run.xs.length - 1
    const j = targetIndex(FIRST)
    const dotJ = run.head.dots[j]
    // the page shows the engine's own dot product, not one recomputed beside it
    expect(dotJ).toBeCloseTo(run.head.q[t].reduce((s, x, i) => s + x * run.head.k[j][i], 0), 10)
    next() // scores
    const svg = pane("图").querySelector("svg")!
    expect(marked(svg, "score")).toContain(fmt(dotJ))
    expect(marked(pane("数字"), "score")).toContain(fmt(dotJ))
    expect(pane("公式").textContent).toContain(dotJ.toFixed(2))
    // the code pane marks the line that computes exactly that number (before the division) and highlights only it
    const code = pane("代码")
    expect(marked(code, "score").join("")).toContain("dot(q[t], kj)")
    expect(marked(code, "score").join("")).not.toContain("Math.sqrt")
    expect([...code.querySelectorAll("[data-current]")].map((e) => e.textContent).join("")).toContain("dot(q[t], kj)")
    expect(code.querySelectorAll("[data-current]")).toHaveLength(1)
    next() // weights
    const w = fmt(run.head.weights[j])
    expect(marked(pane("图").querySelector("svg")!, "weight")).toContain(w)
    expect(marked(pane("数字"), "weight")).toContain(w)
    expect(pane("公式").textContent).toContain(run.head.weights[j].toFixed(2))
  })

  it("lights the same quantity in every view when one is pinned", () => {
    render(<QkvStepThrough />)
    next()
    fireEvent.click(within(screen.getByRole("group", { name: /^量/ })).getByRole("button", { name: "打分 q·k" }))
    for (const name of ["图", "数字", "公式", "代码"]) {
      expect(pane(name).querySelectorAll('[data-q="score"][data-lit]').length, name).toBeGreaterThan(0)
    }
  })

  it("recomputes when the question changes, at any step, and bolds what changed", () => {
    render(<QkvStepThrough />)
    next()
    next()
    next()
    next() // the prediction
    expect(pane("数字").textContent).toContain("预测 7")
    fireEvent.click(screen.getByRole("radio", { name: "问丙" }))
    expect(pane("数字").textContent).toContain("预测 1")
    expect(pane("数字").textContent).toContain("加粗的数字")
  })
})

describe("the scale demo", () => {
  it("measures a dot-product variance near d_k and a softmax that sharpens without scaling", () => {
    for (const d of [1, 4, 64, MAX_D]) {
      const m = measure(d)
      expect(m.variance / d).toBeGreaterThan(0.93)
      expect(m.variance / d).toBeLessThan(1.07)
    }
    expect(measure(MAX_D).maxRaw).toBeGreaterThan(0.95)
    expect(measure(MAX_D).maxScaled).toBeLessThan(0.5)
  })
})
