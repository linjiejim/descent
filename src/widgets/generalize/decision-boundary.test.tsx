/**
 * The numbers behind generalize/decision-boundary: the stored weights are what the engine trains (retrained here),
 * the page's own arithmetic picks the same class as the engine's forward pass for every point, every accuracy the
 * text and the film quote is the one the experiments show, and the geometry the lesson states (a level or tilted
 * plane cuts a circle, the ring is not linearly separable, the spiral features split the spirals) holds on this data.
 * Facts: docs/facts/generalize/decision-boundary.md.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Linear, crossEntropy, rng, tensor } from "@/engine"
import { generate } from "../../../scripts/data/generalize/train-boundary"
import weightsFile from "./boundary-weights.ts?raw"
import {
  BEST_LINE,
  DATASET_ORDER,
  FEATURE_SETS,
  FRAMES,
  LAB_FEATURES,
  LEVEL_GAP,
  LONG_RUN,
  MODEL_KEYS,
  PLANE_RANGE,
  PLANE_START,
  TRAIN,
  bestLineRight,
  classifier,
  dataset,
  featureRows,
  fitOf,
  lift,
  liftFit,
  liftPredict,
  picture,
  planeCircle,
  radiusCircle,
  score,
  spiralPhase,
  unrolledPhase,
  type DatasetId,
  type FeatureSetId,
} from "./boundary"
import { MODELS } from "./boundary-weights"
import { dbValue, levelSliderRange } from "./BoundaryNumbers"
import { FeatureLab, featureNote, formulaText } from "./FeatureLab"
import { pct, pctSpoken } from "./boundary-format"
import { LiftLab, liftNote } from "./LiftLab"

afterEach(cleanup)

const acc = (d: DatasetId, f: FeatureSetId) => fitOf(classifier(d, f)).accuracy

describe("the data", () => {
  it("three sets of 200 points, the classes alternating (point i is class i % 2) so the film can carry each point", () => {
    for (const d of DATASET_ORDER) {
      const { points, labels } = dataset(d)
      expect(points).toHaveLength(200)
      labels.forEach((l, i) => expect(l).toBe(i % 2))
      for (const p of points) expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true)
    }
  })

  it("every point sits inside its plot's frame, and every frame is 4 : 3", () => {
    for (const d of DATASET_ORDER) {
      const fr = FRAMES[d]
      expect((fr.x[1] - fr.x[0]) / (fr.y[1] - fr.y[0])).toBeCloseTo(4 / 3, 1)
      for (const [x, y] of dataset(d).points) {
        expect(x).toBeGreaterThan(fr.x[0])
        expect(x).toBeLessThan(fr.x[1])
        expect(y).toBeGreaterThan(fr.y[0])
        expect(y).toBeLessThan(fr.y[1])
      }
    }
  })
})

describe("the trained models are the engine's", () => {
  it("boundary-weights.ts is exactly what scripts/data/generalize/train-boundary.ts writes (retrained here)", () => {
    expect(generate()).toBe(weightsFile)
  }, 30_000)

  it("the page's score picks the same class as the engine's forward pass, for every point of every model; same loss", () => {
    for (const [d, f] of MODEL_KEYS) {
      const t = MODELS[`${d}/${f}`]
      const { X, n, d: dim } = featureRows(d, f)
      const model = new Linear(dim, 2, rng(0))
      model.W.data.set(t.W.flat())
      model.b!.data.set(t.b)
      const logits = model.forward(tensor(X, [n, dim]))
      const engineLoss = crossEntropy(logits, dataset(d).labels).data[0]
      const m = classifier(d, f)
      const { points } = dataset(d)
      let right = 0
      points.forEach(([a, b], i) => {
        const engine = logits.data[2 * i + 1] > logits.data[2 * i] ? 1 : 0
        expect(score(m, a, b) > 0 ? 1 : 0, `${d}/${f} point ${i}`).toBe(engine)
        if (engine === dataset(d).labels[i]) right++
      })
      expect(right / n).toBe(t.accuracy)
      expect(fitOf(m).accuracy).toBe(t.accuracy)
      expect(Math.abs(fitOf(m).loss - engineLoss)).toBeLessThan(1e-5)
      expect(Math.abs(t.loss - engineLoss)).toBeLessThan(1e-6)
    }
  })

  it("one training setting for every model", () => {
    expect(TRAIN).toEqual({ initSeed: 1, steps: 600, lr: 0.1, weightDecay: 0 })
  })
})

describe("the numbers the text and the film quote", () => {
  it("the ring: a straight line 53.5% (107 of 200), still 53.5% at 4000 steps; second-degree terms or x₁² + x₂²: all 200", () => {
    expect(pct(acc("circles", "linear"))).toBe("53.5%")
    expect(fitOf(classifier("circles", "linear")).right).toBe(107)
    expect(LONG_RUN.steps).toBe(4000)
    expect(pct(LONG_RUN.accuracy)).toBe("53.5%")
    expect(acc("circles", "quad")).toBe(1)
    expect(acc("circles", "cubic")).toBe(1)
    expect(acc("circles", "radius")).toBe(1)
    expect(pctSpoken(acc("circles", "linear"))).toBe("百分之五十三点五")
  })

  it("the moons: 87.0% → 86.5% with second-degree terms → 99.5% with third-degree ones", () => {
    expect(pct(acc("moons", "linear"))).toBe("87.0%")
    expect(pct(acc("moons", "quad"))).toBe("86.5%")
    expect(pct(acc("moons", "cubic"))).toBe("99.5%")
  })

  it("the spirals: 49.5% → 45.5% (while the cross-entropy falls 0.682 → 0.676) → 91.0% (18 wrong); the spiral features: all 200", () => {
    expect(pct(acc("spirals", "linear"))).toBe("49.5%")
    expect(pct(acc("spirals", "quad"))).toBe("45.5%")
    expect(pctSpoken(acc("spirals", "quad"))).toBe("百分之四十五点五")
    const lin = fitOf(classifier("spirals", "linear"))
    const quad = fitOf(classifier("spirals", "quad"))
    expect(quad.loss).toBeLessThan(lin.loss)
    expect(quad.accuracy).toBeLessThan(lin.accuracy)
    expect(dbValue("spiralLossLin")).toBe("0.682")
    expect(dbValue("spiralLossQuad")).toBe("0.676")
    expect(pct(acc("spirals", "cubic"))).toBe("91.0%")
    expect(dbValue("spiralCubicWrong")).toBe("18")
    expect(acc("spirals", "spiral")).toBe(1)
  })

  it("the best any straight line can do on the ring is 145 of 200 (72.5%), checked against a fine sweep of directions", () => {
    expect(BEST_LINE.circles).toBe(145)
    expect(bestLineRight("circles")).toBe(145)
    expect(dbValue("bestLine")).toBe("72.5%")
    // a sweep of 2000 directions never beats it, and comes close
    const { points, labels } = dataset("circles")
    let sweep = 0
    for (let k = 0; k < 2000; k++) {
      const a = (k / 2000) * Math.PI
      const order = points.map(([x, y], i) => [x * Math.cos(a) + y * Math.sin(a), labels[i]] as [number, number]).sort((u, v) => u[0] - v[0])
      let l1 = 0
      let l0 = 0
      for (let m = 0; m <= 200; m++) {
        sweep = Math.max(sweep, l1 + 100 - l0, l0 + 100 - l1)
        if (m < 200) order[m][1] === 1 ? l1++ : l0++
      }
    }
    expect(sweep).toBeLessThanOrEqual(145)
    expect(sweep).toBeGreaterThanOrEqual(143)
    // the trained line is not the most accurate line: training lowers the cross-entropy, not the count of mistakes
    expect(fitOf(classifier("circles", "linear")).right).toBeLessThan(BEST_LINE.circles)
  }, 30_000)

  it("the text's numbers", () => {
    expect(dbValue("n")).toBe("200")
    expect(dbValue("startC")).toBe("1.00")
    expect(dbValue("startAcc")).toBe("68.5%")
    expect(dbValue("levelLo")).toBe("0.32")
    expect(dbValue("levelHi")).toBe("0.57")
    expect(dbValue("moonsLin")).toBe("87.0%")
    expect(dbValue("moonsCubicWrong")).toBe("1")
    expect(dbValue("ringQuad")).toBe("100.0%")
    expect(dbValue("longSteps")).toBe("4000")
    expect(dbValue("steps")).toBe("600")
  })
})

describe("the ring lifted: a flat plane cuts a circle", () => {
  it("heights x₁² + x₂²: the inner points all below 0.311, the ring all above 0.576; a level plane between separates all 200", () => {
    expect(LEVEL_GAP.low).toBeCloseTo(0.3109, 4)
    expect(LEVEL_GAP.high).toBeCloseTo(0.5764, 4)
    expect(liftFit({ c: (LEVEL_GAP.low + LEVEL_GAP.high) / 2, k: 0 }).right).toBe(200)
    expect(liftFit({ c: LEVEL_GAP.low - 0.01, k: 0 }).right).toBeLessThan(200)
    expect(liftFit({ c: LEVEL_GAP.high + 0.01, k: 0 }).right).toBeLessThan(200)
    // the slider's reachable values: 0.32 … 0.57
    expect(levelSliderRange()).toEqual({ lo: 0.32, hi: 0.57 })
  })

  it("any plane height = c + k·x₁ cuts, seen from above, the circle (x₁ − k/2)² + x₂² = c + k²/4", () => {
    for (const c of [0.1, 0.45, 1, 1.6])
      for (const k of [-1, -0.4, 0, 0.55, 1]) {
        const circle = planeCircle({ c, k })!
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * 2 * Math.PI
          const x = circle.cx + circle.r * Math.cos(a)
          const y = circle.cy + circle.r * Math.sin(a)
          expect(lift(x, y)).toBeCloseTo(c + k * x, 10)
        }
        // inside the circle is below the plane
        expect(liftPredict({ c, k }, circle.cx, circle.cy)).toBe(1)
      }
    expect(planeCircle({ c: 0, k: 0 })).toBeNull()
  })

  it("the plane starts at height 1 (radius 1): 137 of 200, the outer points inside the circle wrong", () => {
    expect(PLANE_START).toEqual({ c: 1, k: 0 })
    expect(liftFit(PLANE_START).right).toBe(137)
    expect(planeCircle(PLANE_START)).toEqual({ cx: 0, cy: 0, r: 1 })
  })

  it("the trained x₁, x₂, x₁² + x₂² model's boundary is a circle too: every point on it scores 0", () => {
    const m = classifier("circles", "radius")
    const c = radiusCircle(m)
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * 2 * Math.PI
      expect(Math.abs(score(m, c.cx + c.r * Math.cos(a), c.cy + c.r * Math.sin(a)))).toBeLessThan(1e-9)
    }
    // between the two groups
    expect(c.r * c.r).toBeGreaterThan(LEVEL_GAP.low * 0.8)
    expect(c.r * c.r).toBeLessThan(LEVEL_GAP.high * 1.2)
  })
})

describe("why no straight line separates the ring", () => {
  /** Convex hull (monotone chain), counter-clockwise. */
  function hull(pts: [number, number][]) {
    const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    const lower: [number, number][] = []
    for (const q of p) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
      lower.push(q)
    }
    const upper: [number, number][] = []
    for (const q of [...p].reverse()) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
      upper.push(q)
    }
    return [...lower.slice(0, -1), ...upper.slice(0, -1)]
  }

  it("every inner point lies inside the polygon the ring's points make (their convex hull)", () => {
    const { points, labels } = dataset("circles")
    const ring = points.filter((_, i) => labels[i] === 0)
    const h = hull(ring)
    for (const [x, y] of points.filter((_, i) => labels[i] === 1)) {
      for (let i = 0; i < h.length; i++) {
        const a = h[i]
        const b = h[(i + 1) % h.length]
        expect((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])).toBeGreaterThan(0)
      }
    }
  })
})

describe("the spiral features", () => {
  it("θ − 3πr is near 0 on one spiral and near π on the other (within π/2, mod 2π)", () => {
    const { points, labels } = dataset("spirals")
    points.forEach(([x, y], i) => {
      const q = unrolledPhase(x, y)
      expect(Math.abs(q - labels[i] * Math.PI)).toBeLessThan(Math.PI / 2)
      expect(Math.cos(spiralPhase(x, y)) > 0 ? 0 : 1).toBe(labels[i])
    })
  })
})

describe("the second-degree boundary is a conic, and a feature that is a weighted sum of the others adds nothing", () => {
  it("the spirals' second-degree boundary is a hyperbola: B² − 4AC > 0", () => {
    const m = classifier("spirals", "quad")
    const [, , A, B, C] = m.w
    expect(B * B - 4 * A * C).toBeGreaterThan(0)
  })

  it("XOR: (x₁ − x₂)² separates it with one threshold; x₁ + x₂ and x₁² do not", () => {
    const pts: [number, number, number][] = [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
      [1, 0, 1],
    ]
    const separable = (f: (a: number, b: number) => number) => {
      const zero = pts.filter((p) => p[2] === 0).map((p) => f(p[0], p[1]))
      const one = pts.filter((p) => p[2] === 1).map((p) => f(p[0], p[1]))
      return Math.max(...zero) < Math.min(...one) || Math.max(...one) < Math.min(...zero)
    }
    expect(separable((a, b) => (a - b) ** 2)).toBe(true)
    expect(separable((a, b) => a + b)).toBe(false)
    expect(separable((a) => a * a)).toBe(false)
  })
})

describe("the experiments", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it("把点抬起来: both sliders to both ends, and the notes say what the numbers say", () => {
    const { container } = render(<LiftLab />)
    expect(container.textContent).toContain("137 / 200")
    expect(container.textContent).toContain("外环有 63 个点比隔板低")
    for (const s of sliders())
      for (const v of [s.min, s.max, s.min]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    for (const c of [PLANE_RANGE.c.min, 0.45, PLANE_RANGE.c.max])
      for (const k of [PLANE_RANGE.k.min, 0, PLANE_RANGE.k.max]) expect(liftNote({ c, k }).text).not.toMatch(/NaN|undefined|Infinity/)
    expect(liftNote({ c: 0, k: 0 }).text).toContain("只在原点碰到碗底")
    expect(liftNote({ c: 0.45, k: 0 }).tone).toBe("good")
    expect(liftNote({ c: 0.45, k: 0.5 }).text).toContain("圆心挪到了 (0.25, 0)")
  })

  it("加特征，弯直线: every data set with every feature set renders, and the note quotes the shown numbers", () => {
    const { container } = render(<FeatureLab />)
    expect(container.textContent).toContain("107 / 200")
    for (const d of DATASET_ORDER) {
      fireEvent.click(screen.getByRole("radio", { name: { circles: "圆环", moons: "月牙", spirals: "螺旋" }[d] }))
      for (const f of LAB_FEATURES) {
        fireEvent.click(screen.getByRole("radio", { name: FEATURE_SETS[f].label }))
        const fit = fitOf(classifier(d, f))
        expect(container.textContent).toContain(`${fit.right} / 200`)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        expect(featureNote(d, f).text).not.toMatch(/NaN|undefined/)
        expect(formulaText(d, f)).not.toMatch(/NaN/)
        expect(picture(classifier(d, f)).boundary.length).toBeGreaterThan(0)
      }
    }
    expect(featureNote("moons", "quad").text).toContain("87.0% → 86.5%")
    expect(featureNote("spirals", "quad").text).toContain("49.5% → 45.5%，反而低了。交叉熵却从 0.682 降到 0.676")
    expect(featureNote("moons", "quad").text).not.toContain("螺旋")
    expect(featureNote("moons", "cubic").text).toContain("99.5%")
    expect(featureNote("circles", "cubic").text).toContain("4 个三次项")
  })
})
