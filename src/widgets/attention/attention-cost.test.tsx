/**
 * attention/attention-cost: the formulas against a real run of the engine (scores computed, numbers actually read,
 * sizes of keys, values and weights), the numbers the lesson and the film quote, and the experiments.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GPT, causalSelfAttention, rng, tensor } from "@/engine"
import { BOOK, BUDGET, GOALS, HEADS, LENGTHS, MIN_WEIGHTS, START, WIDTHS, big, coreMacs, cost, crossover, gb, kvNumbers, layerMacs, layerWeights, matrixCells, mlpMacs, neededScores, projMacs, scoreNumbers, type Setup } from "./attention-cost"
import { timeAttention } from "./attention-cost-bench"
import { AttentionCostTimingLab, cellRatio } from "./AttentionCostTimingLab"
import { AttentionCostBuildLab } from "./AttentionCostBuildLab"

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe("the formulas against the engine", () => {
  const B = 2
  const h = 4
  const C = 16
  const T = 12
  const r = rng(1)
  const data = Float32Array.from({ length: B * T * 3 * C }, () => r.normal(0, 1))

  it("computes T(T+1)/2 scores per head and keeps a T × T matrix", () => {
    const { att, scores } = causalSelfAttention(tensor(data, [B * T, 3 * C]), B, T, h, true)
    expect(att.length).toBe(B * scoreNumbers(T, h))
    expect([...scores!].filter(Number.isFinite).length).toBe(B * h * neededScores(T))
  })

  it("does L·C·T(T+1) multiply-adds to score and mix (counted from the engine's reads of q, k and v)", () => {
    const x = tensor(data, [B * T, 3 * C])
    let reads = 0
    const proxy = new Proxy(x.data, {
      get(target, prop) {
        if (typeof prop === "string" && /^\d+$/.test(prop)) reads++
        return Reflect.get(target, prop)
      },
    })
    Object.defineProperty(x, "data", { value: proxy })
    causalSelfAttention(x, B, T, h)
    const macs = B * coreMacs(T, C)
    // half are scoring (two reads per multiply-add: q and k), half are mixing (one read: v)
    expect(reads).toBe(2 * (macs / 2) + macs / 2)
  })

  it("has the weight, key and value sizes of a real GPT", () => {
    const model = new GPT({ vocabSize: 20, blockSize: T, nLayer: 3, nHead: h, nEmbd: C }, rng(2))
    const matrices = [...model.params].filter(([name, p]) => name.includes(".h.") && p.shape.length === 2).reduce((n, [, p]) => n + p.size, 0)
    expect(matrices).toBe(layerWeights(3, C))
    const size = (name: string) => model.params.get(`transformer.h.0.${name}`)!.size
    expect(size("attn.c_attn.weight") + size("attn.c_proj.weight")).toBe(projMacs(1, C))
    expect(size("mlp.c_fc.weight") + size("mlp.c_proj.weight")).toBe(mlpMacs(1, C))
    const { trace } = model.forward(Array.from({ length: B * T }, (_, i) => i % 20), B, T, { trace: true })
    expect(trace!.layers.reduce((n, l) => n + l.k.length + l.v.length, 0)).toBe(B * kvNumbers(T, 3, C))
    expect(trace!.layers.reduce((n, l) => n + [...l.scores].filter(Number.isFinite).length, 0)).toBe(B * 3 * h * neededScores(T))
  })

  it("one token at a time: step n is one row of n scores, and the rows add up to one pass", () => {
    const n = 24
    const x = tensor(Float32Array.from({ length: n * 6 }, () => r.normal(0, 1)), [n, 6])
    const { scores } = causalSelfAttention(x, 1, n, 1, true)
    const rows = Array.from({ length: n }, (_, i) => [...scores!.slice(i * n, (i + 1) * n)].filter(Number.isFinite).length)
    expect(rows).toEqual(Array.from({ length: n }, (_, i) => i + 1))
    expect(rows.reduce((a, b) => a + b, 0)).toBe(neededScores(n))
  })
})

describe("the numbers the lesson and the film quote", () => {
  it("12 and 24 tokens: 144 and 576 cells; 10 000 tokens add up to about 5000 万", () => {
    expect([matrixCells(12), matrixCells(24), neededScores(12)]).toEqual([144, 576, 78])
    expect(neededScores(10_000)).toBe(50_005_000)
  })

  it("doubling multiplies the scores by nearly 4, a little less at short lengths", () => {
    expect(cellRatio(8)).toBeCloseTo(3.78, 2)
    expect(cellRatio(1024)).toBeCloseTo(3.998, 3)
  })

  it("scoring-and-mixing passes the MLP at 8C − 1", () => {
    for (const C of [64, 768, 2048]) {
      expect(coreMacs(crossover(C), C)).toBe(mlpMacs(crossover(C), C))
      expect(coreMacs(crossover(C) + 1, C)).toBeGreaterThan(mlpMacs(crossover(C) + 1, C))
    }
    expect(crossover(768)).toBe(6143)
  })

  it("the predict question: one layer 768 wide, 1000 → 2000 tokens, about 2.2 times", () => {
    expect(layerMacs(2000, 768) / layerMacs(1000, 768)).toBeCloseTo(2.2, 1)
  })

  it("heads change the matrix size, not the multiply-adds or the KV cache", () => {
    const a = cost({ ...START, h: 8 })
    const b = cost({ ...START, h: 16 })
    expect(b.cells).toBe(2 * a.cells)
    expect(b.scoreBytes).toBe(2 * a.scoreBytes)
    expect([b.macs, b.kvBytes]).toEqual([a.macs, a.kvBytes])
  })

  it("the film's example: 12 layers, 768 wide, 8 heads, 131072 tokens", () => {
    const s = { T: 131072, L: 12, C: 768, h: 8, B: 1, chunked: false }
    const c = cost(s)
    expect([gb(c.scoreBytes), gb(c.kvBytes), big(c.macs)]).toEqual(["275 GB", "4.83 GB", "169 万亿"])
    expect(cost({ ...s, chunked: true }).macs).toBe(c.macs)
    expect(GOALS.book({ ...s, chunked: true })).toBe(true)
  })
})

describe("the build game", () => {
  const all: Setup[] = []
  for (const T of LENGTHS) for (let L = 1; L <= 32; L++) for (const C of WIDTHS) for (const h of HEADS) for (const B of [1, 2, 4, 8, 16]) for (const chunked of [false, true]) all.push({ T, L, C, h, B, chunked })

  it("meets no goal at the start, and each goal has a solution", () => {
    expect(Object.values(GOALS).some((g) => g(START))).toBe(false)
    for (const [name, goal] of Object.entries(GOALS)) expect(all.some(goal), name).toBe(true)
  })

  it("the book cannot be read with the whole score matrix, whatever the heads", () => {
    expect(all.some((s) => s.T >= BOOK && !s.chunked && cost(s).weights >= MIN_WEIGHTS && cost(s).bytes <= BUDGET.bytes)).toBe(false)
  })
})

describe("the experiments", () => {
  it("times the engine's attention, longer for longer texts", () => {
    expect(timeAttention(256, 5, 1)).toBeGreaterThan(timeAttention(32, 5, 1))
  })

  it("the timing lab says so when there are no workers", () => {
    render(<AttentionCostTimingLab />)
    fireEvent.click(screen.getByRole("button", { name: /开始量/ }))
    expect(document.body.textContent).toContain("开不了后台线程")
  })

  it("the build lab has no NaN at both ends of every slider", () => {
    const { container } = render(<AttentionCostBuildLab />)
    for (const slider of container.querySelectorAll<HTMLInputElement>('input[type="range"]'))
      for (const v of [slider.min, slider.max]) {
        fireEvent.change(slider, { target: { value: v } })
        expect(container.textContent).not.toMatch(/NaN|undefined|Infinity/)
      }
  })
})
