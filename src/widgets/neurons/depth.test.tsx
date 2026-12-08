/**
 * neurons/depth: the pieces are the network's, the numbers the text and film quote are what the code computes, and
 * the experiments hold up with every control at its ends.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MLP, rng } from "@/engine"
import { DATA, GOALS, TRAIN, dataset, judge, layersOf, maxPiecesOneLayer, montufarPieces, mistakes, picture, startRun, trainFull } from "./depth"
import { SWEEPS, SEEDS, keyOf, sweep } from "../../../scripts/data/neurons/depth-sweeps"
import { SWEEP_RESULTS, SWEEP_SEEDS } from "./depth-sweeps"
import { depthNumbers, depthValue } from "./DepthNumbers"
import { FOLDS, foldNet, foldPieces, pieces, sample, wideNet, widePieces } from "./fold"
import { boundary, forward2, partition, sides, type Layer } from "./regions"
import { DEFAULTS, DepthLab, note } from "./DepthLab"
import { FoldLab, fold } from "./FoldLab"

const centroid = (pts: [number, number][]) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] as const

describe("the pieces are exactly where the network is flat", () => {
  it("on every piece, the piece's plane is the network's output (one, two and four layers, trained and untrained)", () => {
    for (const [id, w, d, trained] of [
      ["circles", 3, 1, true],
      ["moons", 6, 2, true],
      ["spirals", 8, 4, false],
    ] as const) {
      const run = trained ? trainFull(id, w, d, 2) : startRun(id, w, d, 2)
      const L = layersOf(run.net)
      const { pieces: ps } = picture(run)
      expect(ps.length).toBeGreaterThan(1)
      for (const p of ps) {
        const [cx, cy] = centroid(p.pts)
        expect(Math.abs(forward2(L, cx, cy) - (p.gx * cx + p.gy * cy + p.c))).toBeLessThan(1e-4)
      }
    }
  })

  it("pieces tile the picture: their areas add up to the box", () => {
    const run = trainFull("spirals", 8, 2, 1)
    const { pieces: ps } = picture(run)
    const area = (pts: [number, number][]) => Math.abs(pts.reduce((s, [x1, y1], i) => s + x1 * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y1, 0)) / 2
    const { x0, x1, y0, y1 } = run.data.box
    expect(ps.reduce((s, p) => s + area(p.pts), 0)).toBeCloseTo((x1 - x0) * (y1 - y0), 6)
  })

  it("a first-layer crease is one straight line across the picture; a later layer's is straight inside each piece and turns", () => {
    const run = trainFull("moons", 6, 2, 1)
    const { creases } = picture(run)
    const first = creases.filter((c) => c.layer === 0)
    // every bit of first-layer neuron o lies on one line
    for (const o of new Set(first.map((c) => c.neuron))) {
      const bits = first.filter((c) => c.neuron === o)
      const [a, b] = [bits[0].a, bits[0].b]
      const dir = [b[0] - a[0], b[1] - a[1]]
      for (const c of bits)
        for (const p of [c.a, c.b]) {
          const cross = dir[0] * (p[1] - a[1]) - dir[1] * (p[0] - a[0])
          expect(Math.abs(cross)).toBeLessThan(1e-9)
        }
    }
    // some second-layer crease changes direction
    const second = creases.filter((c) => c.layer === 1)
    const turns = [...new Set(second.map((c) => c.neuron))].some((o) => {
      const dirs = second.filter((c) => c.neuron === o).map((c) => Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]))
      return dirs.some((t) => Math.abs(Math.sin(t - dirs[0])) > 0.05)
    })
    expect(turns).toBe(true)
  })

  it("one layer of n ReLUs in general position cuts the plane into 1 + n + n(n−1)/2 pieces (6 → 22, 10 → 56, 32 → 529)", () => {
    expect([6, 10, 32].map(maxPiecesOneLayer)).toEqual([22, 56, 529])
    for (const n of [6, 10]) {
      const net = new MLP([2, n, 1], rng(5), "relu")
      const L: Layer[] = net.layers.map((l) => ({ W: l.W.data, b: l.b!.data, nIn: l.W.shape[1], nOut: l.W.shape[0] }))
      // big enough that every crossing of the lines is inside
      expect(partition(L, { x0: -1e4, x1: 1e4, y0: -1e4, y1: 1e4 }, 1e-9).pieces.length).toBe(maxPiecesOneLayer(n))
    }
  })

  it("Montúfar et al.'s bound for four layers of 8 on two inputs: (4²)³ × 37 = 151552", () => {
    expect(montufarPieces([8, 8, 8, 8])).toBe(151552)
    expect(montufarPieces([8])).toBe(maxPiecesOneLayer(8))
  })
})

describe("degenerate networks are drawn right", () => {
  const BOX = { x0: -1, x1: 1, y0: -1, y1: 1 }
  const unit = (W: number[], b: number[], nIn: number, nOut: number): Layer => ({ W, b, nIn, nOut })
  const areaOf = (pts: [number, number][]) =>
    Math.abs(pts.reduce((s, [x1, y1], i) => s + x1 * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y1, 0)) / 2

  it("a hidden neuron that is zero everywhere does not split the box or draw a crease", () => {
    const part = partition([unit([0, 0, 1, 0], [0, 0], 2, 2), unit([1, 1], [0.5], 2, 1)], BOX)
    // only the second neuron (relu(x)) cuts: two pieces, one crease, covering the whole box
    expect(part.pieces).toHaveLength(2)
    expect(part.creases).toHaveLength(1)
    expect(part.creases[0].neuron).toBe(1)
    expect(part.pieces.reduce((s, p) => s + areaOf(p.pts), 0)).toBeCloseTo(4, 9)
  })

  it("f = relu(x): the boundary is the line x = 0, and the all-zero half is all class 0", () => {
    const part = partition([unit([1, 0], [0], 2, 1), unit([1], [0], 1, 1)], BOX)
    const edge = boundary(part.pieces)
    expect(edge).toHaveLength(1)
    for (const [a, b] of edge) {
      expect(a[0]).toBeCloseTo(0, 9)
      expect(b[0]).toBeCloseTo(0, 9)
    }
    const { one, zero } = sides(part.pieces)
    expect(one.reduce((s, q) => s + areaOf(q), 0)).toBeCloseTo(2, 9)
    expect(zero.reduce((s, q) => s + areaOf(q), 0)).toBeCloseTo(2, 9)
  })

  it("f = relu(x) - relu(-x) = x: the true boundary x = 0 runs along the edge shared by two pieces", () => {
    const part = partition([unit([1, 0, -1, 0], [0, 0], 2, 2), unit([1, -1], [0], 2, 1)], BOX)
    const edge = boundary(part.pieces)
    expect(edge).toHaveLength(1)
    const [a, b] = edge[0]
    expect(a[0]).toBeCloseTo(0, 9)
    expect(b[0]).toBeCloseTo(0, 9)
    expect(Math.abs(a[1] - b[1])).toBeCloseTo(2, 9)
    const { one, zero } = sides(part.pieces)
    expect(one.reduce((s, q) => s + areaOf(q), 0)).toBeCloseTo(2, 9)
    expect(zero.reduce((s, q) => s + areaOf(q), 0)).toBeCloseTo(2, 9)
  })
})

describe("the seed sweeps the text and film quote", () => {
  it(
    "retraining every run gives depth-sweeps.ts exactly",
    () => {
      expect(SWEEP_SEEDS).toBe(SEEDS)
      for (const [id, w, d] of SWEEPS) expect(sweep(id, w, d), keyOf(id, w, d)).toEqual(SWEEP_RESULTS[keyOf(id, w, d)])
    },
    180_000,
  )

  it("the numbers: two neurons never enclose the disc, three sometimes do; four narrow layers never train on the spiral", () => {
    const v = depthNumbers()
    expect(v.seeds).toBe(20)
    expect(v.ringTwoBestWrong).toBe(27)
    expect(depthValue("ringTwoBestAcc")).toBe("86.5%")
    expect(v.ringThreeOk).toBe(8)
    expect(v.spOneOk).toBe(10)
    expect(v.spTwoOk).toBe(11)
    expect(v.spFourOk).toBe(0)
    expect(v.spFourStuck).toBe(10)
    expect([v.spOnePieces, v.spTwoPieces, v.spFourPieces]).toEqual([64, 81, 29])
    expect(depthValue("deep4x8")).toBe("15.2 万")
  })
})

describe("the challenge", () => {
  it("圆环 is met by one layer of 3 from start 2, not from start 1, and never by 2 neurons", () => {
    expect(judge(trainFull("circles", 3, 1, 2)).ring).toBe(true)
    expect(judge(trainFull("circles", 3, 1, 1)).ring).toBe(false)
    expect(judge(trainFull("circles", 2, 1, 1)).ring).toBe(false)
    // too wide, or two layers: not this goal even when every point is right
    expect(mistakes(trainFull("circles", 8, 1, 1))).toBe(0)
    expect(judge(trainFull("circles", 8, 1, 1)).ring).toBe(false)
    // an untrained network never meets a goal
    expect(judge(startRun("circles", 3, 1, 2)).ring).toBe(false)
  })

  it("螺旋 can be met both ways the hint names, within the first few starts", () => {
    const max = GOALS.spiral.maxNeurons
    const firstOk = (w: number, d: number) => [1, 2, 3, 4, 5].find((s) => judge(trainFull("spirals", w, d, s)).spiral)
    expect(firstOk(max, 1)).toBeDefined()
    expect(firstOk(max / 2, 2)).toBeDefined()
  })

  it("the data: 200 points of each kind of data, half each class", () => {
    for (const id of ["circles", "moons", "spirals"] as const) {
      const d = dataset(id)
      expect(d.points.length).toBe(DATA.n)
      expect(d.labels.filter((l) => l === 1).length).toBe(DATA.n / 2)
      for (const [x, y] of d.points) {
        expect(x).toBeGreaterThan(d.box.x0)
        expect(x).toBeLessThan(d.box.x1)
        expect(y).toBeGreaterThan(d.box.y0)
        expect(y).toBeLessThan(d.box.y1)
      }
    }
    expect(TRAIN.steps).toBe(1000)
  })

  it("the note says untrained, stuck and all right in words", () => {
    const fresh = startRun(DEFAULTS.data, DEFAULTS.width, DEFAULTS.depth, DEFAULTS.seed)
    expect(note(fresh, picture(fresh), false).text).toContain("还没训练")
    const good = trainFull("circles", 3, 1, 2)
    expect(note(good, picture(good), false)).toMatchObject({ tone: "good" })
    const stuck = trainFull("spirals", 4, 4, 4)
    expect(mistakes(stuck)).toBe(100)
    expect(note(stuck, picture(stuck), false)).toMatchObject({ tone: "bad" })
  })
})

describe("folding a line", () => {
  it("k layers of 2 fold [0, 1] into 2^k pieces; one layer of the same 2k gives 2k + 1", () => {
    for (let k = FOLDS.min; k <= FOLDS.max; k++) {
      expect(foldPieces(k)).toBe(2 ** k)
      expect(widePieces(k)).toBe(2 * k + 1)
    }
    const v = depthNumbers()
    expect([v.fold4, v.wide4, v.fold6, v.wide6]).toEqual([16, 9, 64, 13])
  })

  it("the folded graph is the tent applied k times: peaks of height 1 at the odd multiples of 2^−k", () => {
    const k = 3
    const pts = sample(foldNet(k), 2 ** 6 + 1)
    for (const [x, y] of pts) {
      let t = x
      for (let i = 0; i < k; i++) t = t <= 0.5 ? 2 * t : 2 - 2 * t
      expect(y).toBeCloseTo(t, 5)
    }
  })

  it("the pieces agree with the engine's forward pass", () => {
    for (const net of [foldNet(5), wideNet(10)]) {
      const ps = pieces(net)
      for (const [x, y] of sample(net, 257)) {
        const p = ps.find((q) => x >= q.x0 - 1e-12 && x <= q.x1 + 1e-12)!
        expect(y).toBeCloseTo(p.g * x + p.c, 4)
      }
    }
  })

  it("the note: wider wins by one at one and two layers, deeper from three on", () => {
    expect(fold(2).deep.pieces.length).toBeLessThan(fold(2).wide.pieces.length)
    expect(fold(3).deep.pieces.length).toBeGreaterThan(fold(3).wide.pieces.length)
  })
})

describe("the experiments render, and hold up with every control at its ends", () => {
  it("DepthLab: no NaN at the slider ends, and the goals are listed", () => {
    render(<DepthLab />)
    expect(screen.getByText(/圆环：只用 1 层/)).toBeTruthy()
    for (const input of screen.getAllByRole("slider") as HTMLInputElement[]) {
      for (const value of [input.min, input.max]) {
        fireEvent.change(input, { target: { value } })
        expect(document.body.textContent).not.toMatch(/NaN|undefined/)
      }
    }
    // the widest, deepest network still draws
    expect(screen.getByRole("img", { name: /4 层每层 16 个神经元/ })).toBeTruthy()
    cleanup()
  })

  it("FoldLab: no NaN at the slider ends", () => {
    render(<FoldLab />)
    for (const input of screen.getAllByRole("slider") as HTMLInputElement[]) {
      for (const value of [input.min, input.max]) {
        fireEvent.change(input, { target: { value } })
        expect(document.body.textContent).not.toMatch(/NaN|undefined/)
      }
    }
    expect(screen.getAllByText(/64 段/).length).toBeGreaterThan(0)
    cleanup()
  })
})
