/**
 * neurons/nonlinearity: the numbers the text, the experiments and the film quote, against the functions that make
 * them. The ring's trained results (RING_RESULTS) are trained again here, run by run.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { rng } from "@/engine"
import { LinearStackLab, gapText, shapes, stackNote } from "./LinearStackLab"
import { nlValue } from "./NonlinearityNumbers"
import { RingGateLab, ringNote, ringState } from "./RingGateLab"
import { boundaryPath, linePath, regionPaths } from "./RingPicture"
import {
  FILM_PAIR,
  FILM_PAIR_MERGED,
  RING,
  RING_RESULTS,
  RING_TRAIN,
  STACK,
  TOY_FLAT,
  TOY_KINK,
  TOY_MERGED,
  allRight,
  apply,
  countBends,
  f3,
  forward,
  merge,
  mergedLine,
  readableSeed,
  ringData,
  scoreDiff,
  scoreDiffFn,
  stackNet,
  stackView,
  toyLinear,
  toyRelu,
  trainedRing,
  type Affine,
} from "./nonlinearity"

const randomStack = (seed: number, sizes: number[]): Affine[] => {
  const r = rng(seed)
  return sizes.slice(1).map((out, i) => ({
    W: Array.from({ length: out }, () => Array.from({ length: sizes[i] }, () => r.uniform(-2, 2))),
    b: Array.from({ length: out }, () => r.uniform(-2, 2)),
  }))
}

describe("linear layers merge into one", () => {
  it("two layers: W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂), for any sizes", () => {
    for (const [seed, sizes] of [
      [1, [2, 3, 2]],
      [2, [1, 3, 3, 3, 1]],
      [3, [2, 8, 8, 8, 2]],
      [4, [4, 1, 4]],
    ] as [number, number[]][]) {
      const layers = randomStack(seed, sizes)
      const m = merge(layers)
      expect(m.W.length).toBe(sizes.at(-1))
      expect(m.W[0].length).toBe(sizes[0])
      const r = rng(seed + 100)
      for (let k = 0; k < 50; k++) {
        const x = Array.from({ length: sizes[0] }, () => r.uniform(-5, 5))
        const a = forward(layers, x, "none")
        const b = apply(m, x)
        a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9))
      }
    }
  })

  it("a layer narrower than both ends limits the merged matrix: 2→1→2 gives two columns on one line", () => {
    const m = merge(randomStack(7, [2, 1, 2]))
    const det = m.W[0][0] * m.W[1][1] - m.W[0][1] * m.W[1][0]
    expect(Math.abs(det)).toBeLessThan(1e-12)
  })

  it("the film's one-number example: ×2 + 1 then ×3 − 4 is ×6 − 1", () => {
    expect(TOY_MERGED.W[0][0]).toBe(6)
    expect(TOY_MERGED.b[0]).toBe(-1)
    for (const x of [-3, -0.5, 0, 1.25, 3]) expect(toyLinear(x)).toBeCloseTo(6 * x - 1, 12)
    expect(nlValue("toy1")).toBe("乘 2 加 1")
    expect(nlValue("toy2")).toBe("乘 3 减 4")
    expect(nlValue("toyMerged")).toBe("乘 6 减 1")
  })

  it("with ReLU between them: flat at −4 left of −0.5, then ×6 − 1, one bend", () => {
    expect(TOY_KINK).toBe(-0.5)
    expect(TOY_FLAT).toBe(-4)
    expect(nlValue("toyKink")).toBe("−0.5")
    for (const x of [-3, -1, -0.6]) expect(toyRelu(x)).toBe(-4)
    for (const x of [-0.5, 0, 1, 3]) expect(toyRelu(x)).toBeCloseTo(6 * x - 1, 12)
    const xs = Array.from({ length: 601 }, (_, i) => -3 + i / 100)
    expect(countBends(xs, xs.map(toyRelu))).toBe(1)
    expect(countBends(xs, xs.map(toyLinear))).toBe(0)
  })

  it("the film's pair of 2×2 layers multiplies out as the film shows it", () => {
    expect(FILM_PAIR_MERGED.W).toEqual([
      [1, 5],
      [1, -1],
    ])
    expect(FILM_PAIR_MERGED.b).toEqual([2, 2])
    const x = [1, 2]
    expect(forward(FILM_PAIR, x, "none")).toEqual(apply(FILM_PAIR_MERGED, x))
  })
})

describe("叠几层线性层", () => {
  it("every weight draw reads at every depth (the rule the seeds were picked by)", () => {
    expect(STACK.seeds).toEqual([1, 4, 6, 10, 25, 26])
    for (const s of STACK.seeds) expect(readableSeed(s), `seed ${s}`).toBe(true)
  })

  it("no gate: the network is the merged line at every depth and draw; ReLU: it bends and leaves it", () => {
    for (const s of STACK.seeds)
      for (let n = STACK.layers.min; n <= STACK.layers.max; n++) {
        const lin = stackView(s, n, "none")
        expect(lin.maxGap, `seed ${s}, ${n} layers`).toBeLessThan(1e-9)
        expect(lin.bends).toBe(0)
        expect(gapText(lin.maxGap)).toBe("0.000000")
        const r = stackView(s, n, "relu")
        expect(r.bends).toBeGreaterThanOrEqual(1)
        expect(r.maxGap).toBeGreaterThan(0.3)
        for (const y of [...r.ys, lin.a, lin.c]) expect(Number.isFinite(y)).toBe(true)
      }
  })

  it("adding a layer keeps the layers you had and the output layer", () => {
    const three = stackNet(1, 3)
    const four = stackNet(1, 4)
    expect(four[0]).toEqual(three[0])
    expect(four[1]).toEqual(three[1])
    expect(four.at(-1)).toEqual(three.at(-1))
    expect(four.length).toBe(4)
  })

  it("the shapes multiply out to one number; the text quotes the opening state", () => {
    expect(shapes(2)).toBe("1×3 · 3×1")
    expect(shapes(3)).toBe("1×3 · 3×3 · 3×1")
    expect(nlValue("stackShapes")).toBe("1×3 · 3×3 · 3×1")
    const v = stackView(1, 3, "none")
    expect(nlValue("stackA")).toBe("−1.11")
    expect(nlValue("stackC")).toBe("0.25")
    expect(stackNote(v, 3, false).text).toContain("乘 −1.11，加 0.25")
    const r = stackView(1, 3, "relu")
    expect(r.bends).toBe(6)
    expect(stackNote(r, 3, true).text).toContain("拐了 6 个弯")
  })

  it("renders; the controls change the picture and never print NaN", () => {
    const { container } = render(<LinearStackLab />)
    expect(container.textContent).toContain("乘 −1.11 加 0.25")
    fireEvent.click(screen.getByRole("switch"))
    expect(container.textContent).toContain("拐了 6 个弯")
    for (let i = 0; i < STACK.seeds.length; i++) {
      fireEvent.click(screen.getByRole("button", { name: "换一组权重" }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
    cleanup()
  })
})

/** Convex hull (monotone chain) and point-in-convex-polygon, for "no straight line separates the two classes". */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: [number, number][]) => {
    const h: [number, number][] = []
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop()
      h.push(q)
    }
    h.pop()
    return h
  }
  return [...half(p), ...half([...p].reverse())]
}
const inside = (poly: [number, number][], q: [number, number]) =>
  poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length]
    return (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0
  })

describe("圆环分得开吗", () => {
  it("the ring: 100 points in the disc, 100 in the ring, and no straight line puts them on two sides", () => {
    const d = ringData()
    expect(d.points.length).toBe(RING.n)
    expect(d.labels.filter((l) => l === 1).length).toBe(100)
    expect(nlValue("half")).toBe("100")
    const outer = hull(d.points.filter((_, i) => d.labels[i] === 0))
    // every disc point lies inside the outer ring's hull: any half-plane holding the whole ring holds them too
    d.points.forEach((p, i) => {
      if (d.labels[i] === 1) expect(inside(outer, p)).toBe(true)
    })
  })

  it("no gate: 1 to 4 linear layers stop at the same cross-entropy, the same 107 points, the same line", () => {
    for (const n of [1, 2, 3, 4]) {
      const run = trainedRing("none", n)
      const e = run.evaluate()
      expect(e.loss).toBeCloseTo(RING_RESULTS.none.loss, 4)
      expect(f3(e.loss)).toBe("0.686")
      expect(e.right).toBe(RING_RESULTS.none.right)
      expect(allRight(run)).toBeNull()
      const m = mergedLine(run.affines())
      expect(m.w[0]).toBeCloseTo(RING_RESULTS.none.w[0], 4)
      expect(m.w[1]).toBeCloseTo(RING_RESULTS.none.w[1], 4)
      expect(m.c).toBeCloseTo(RING_RESULTS.none.c, 4)
    }
    expect(nlValue("linLoss")).toBe("0.686")
    expect(nlValue("linRight")).toBe("107")
  })

  it("no gate, three layers: the cross-entropy reads 0.686 from step 26 to the end", () => {
    const run = trainedRing("none", 3)
    const all = [...run.losses, run.evaluate().loss].map(f3)
    const k = RING_RESULTS.none.flatFrom
    expect(all[k - 1]).not.toBe("0.686")
    expect(all.slice(k).every((v) => v === "0.686")).toBe(true)
    expect(nlValue("linFlat")).toBe("26")
  })

  it("no gate: the merged layer's scores are the network's, to rounding, and its line is the boundary", () => {
    const run = trainedRing("none", 3)
    const layers = run.affines()
    const m = merge(layers)
    const d = ringData()
    const engine = run.engineScores()
    let gap = 0
    d.points.forEach(([a, b], i) => {
      const net = scoreDiff(layers, "none", a, b)
      const one = apply(m, [a, b])
      gap = Math.max(gap, Math.abs(net - (one[1] - one[0])))
      // the plain-array forward the picture uses agrees with the engine's float32 one
      expect(scoreDiffFn(layers, "none")(a, b)).toBeCloseTo(engine[i * 2 + 1] - engine[i * 2], 4)
    })
    expect(gap).toBeLessThan(1e-9)
  })

  it("ReLU and tanh between three layers: every point right from step 35 and 47 on", () => {
    for (const gate of ["relu", "tanh"] as const) {
      const run = trainedRing(gate, 3)
      const e = run.evaluate()
      expect(e.right).toBe(200)
      expect(allRight(run)).toEqual({ first: RING_RESULTS[gate].first, stayed: true })
      // the picture's forward agrees with the engine's
      const d = ringData()
      const engine = run.engineScores()
      const f = scoreDiffFn(run.affines(), gate)
      d.points.forEach(([a, b], i) => expect(f(a, b)).toBeCloseTo(engine[i * 2 + 1] - engine[i * 2], 4))
    }
    expect(nlValue("reluFirst")).toBe("35")
    expect(nlValue("tanhFirst")).toBe("47")
  })

  it("two and four layers with a gate also put every point right", () => {
    for (const gate of ["relu", "tanh"] as const) for (const n of [2, 4]) expect(trainedRing(gate, n).evaluate().right).toBe(200)
  })

  it("the notes say what the runs did", () => {
    const lin = ringNote(ringState(trainedRing("none", 3)))
    expect(lin.text).toContain("0.686")
    expect(lin.text).toContain("107 / 200")
    expect(ringNote(ringState(trainedRing("relu", 3))).text).toContain("第 35 步起全部分对")
    expect(ringNote(ringState(trainedRing("tanh", 3))).text).toContain("第 47 步起全部分对")
  })

  it("the picture: regions, a boundary and the merged line, no NaN", () => {
    const run = trainedRing("relu", 3)
    const f = scoreDiffFn(run.affines(), "relu")
    const [outer, inner] = regionPaths(f)
    expect(outer.length).toBeGreaterThan(0)
    expect(inner.length).toBeGreaterThan(0)
    expect(boundaryPath(f)).not.toMatch(/NaN/)
    const line = mergedLine(trainedRing("none", 3).affines())
    expect(linePath(line.w, line.c)).toMatch(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/)
  })

  it("renders at step 0 with every control, no NaN", () => {
    const { container } = render(<RingGateLab />)
    expect(container.textContent).toContain(`0 / ${RING_TRAIN.steps}`)
    for (const name of ["ReLU", "tanh", "不加"]) {
      fireEvent.click(screen.getByRole("radio", { name }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
