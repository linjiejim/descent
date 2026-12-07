/*
 * The numbers behind 「模型就是带旋钮的函数」 (fit/model): the line ŷ = w·x + b, its two knobs, and what learning
 * changes. The main data is the same twelve points as 损失 and 梯度下降 (descent.ts); two more sets of twelve, on the
 * same x, show what the same formula learns from other points: one sloping down, one curved.
 *
 * Learning here is the engine's gradient descent (Linear → mse → backward → sgdStep), from the same start A as the
 * next two lessons, at one learning rate that never overshoots on these x (it is below 1/λmax, see descent.ts). The
 * lesson does not explain the steps yet (that is 损失 and 梯度下降); it shows which numbers move and which do not.
 * Every run is computed once, here, so the experiment and the film replay the same steps. Tests: model.test.tsx.
 */
import { Linear, mse, rng, sgdStep, tensor } from "@/engine"
import { N, STARTS, XS, YS } from "./descent"

export interface Line {
  w: number
  b: number
}

/** The model: one input x, one prediction ŷ. */
export const predict = (l: Line, x: number) => l.w * x + l.b

// ---------- the knobs (the same ranges as 损失's experiment and the loss map) ----------

export { W_RANGE, B_RANGE } from "./loss"
/** The input the first experiment can ask about: the data's frame. */
export const X_RANGE = { min: 0, max: 3.2, step: 0.01 } as const
/** Where both experiments start: 梯度下降's start A, a line sloping the wrong way. */
export const START: Line = { w: STARTS.A.w, b: STARTS.A.b }
/** The input both experiments and the film ask the model about. No point has x = 2. */
export const PROBE_X = 2
/** Far outside the data, for 「哪里会错」. */
export const FAR_X = 10

// ---------- three sets of twelve points ----------

const round2 = (v: number) => Math.round(v * 100) / 100

/** Another twelve points on the same x: a recipe, a seed, two decimals, like descent.ts's. */
function makeYs(seed: number, f: (x: number) => number, noise: number): number[] {
  const r = rng(seed)
  return XS.map((x) => round2(f(x) + r.normal(0, noise)))
}

export const DOWN_RECIPE = { seed: 11, trueW: -1.2, trueB: 4.4, noise: 0.3 } as const
export const CURVE_RECIPE = { seed: 12, a: 1.6, center: 1.5, low: 0.8, noise: 0.15 } as const
/** The curve the curved points come from (no noise): drawn faintly in the film. */
export const curveAt = (x: number) => CURVE_RECIPE.a * (x - CURVE_RECIPE.center) ** 2 + CURVE_RECIPE.low

export type DataId = "main" | "down" | "curve"
export const DATA_ORDER: DataId[] = ["main", "down", "curve"]
export const DATASETS: Record<DataId, { label: string; name: string; ys: readonly number[] }> = {
  main: { label: "这 12 个点", name: "这 12 个点", ys: YS },
  down: { label: "往下斜的点", name: "往下斜的 12 个点", ys: makeYs(DOWN_RECIPE.seed, (x) => DOWN_RECIPE.trueW * x + DOWN_RECIPE.trueB, DOWN_RECIPE.noise) },
  curve: { label: "弯的点", name: "弯的 12 个点", ys: makeYs(CURVE_RECIPE.seed, curveAt, CURVE_RECIPE.noise) },
}

// ---------- learning: the engine's gradient descent ----------

/**
 * The learning rate and how many steps. 0.13 is just under 1/λmax (descent.ts's `overshoot`), so the line never
 * swings past the points: every step turns it the same way it was going. The Hessian depends only on x, so this
 * holds for all three sets. 200 steps bring w and b to the least-squares line to well under 0.001.
 */
export const LEARN = { lr: 0.13, steps: 200 } as const

const model = new Linear(1, 1, rng(0), { name: "line" })
const X = tensor(XS, [N, 1])

/** One step of learning from (w, b) on `ys`, every number from the engine. */
export function learnStep(l: Line, ys: readonly number[], lr: number = LEARN.lr): Line {
  model.W.data[0] = l.w
  model.b!.data[0] = l.b
  model.W.zeroGrad()
  model.b!.zeroGrad()
  const loss = mse(model.forward(X), ys)
  loss.backward()
  for (const p of model.parameters()) sgdStep(p.data, p.grad!, lr)
  return { w: model.W.data[0], b: model.b!.data[0] }
}

/** The knobs after every step: run[0] is the start, run[k] after k steps. */
export function learnRun(ys: readonly number[], start: Line = START, steps: number = LEARN.steps, lr: number = LEARN.lr): Line[] {
  const out: Line[] = [{ w: Math.fround(start.w), b: Math.fround(start.b) }]
  for (let k = 0; k < steps; k++) out.push(learnStep(out[k], ys, lr))
  return out
}

/** The three runs the experiment and the film replay. */
export const RUNS: Record<DataId, Line[]> = {
  main: learnRun(DATASETS.main.ys),
  down: learnRun(DATASETS.down.ys),
  curve: learnRun(DATASETS.curve.ys),
}

/** Where each run ends: what the model has learned from that set. */
export const LEARNED: Record<DataId, Line> = {
  main: RUNS.main[LEARN.steps],
  down: RUNS.down[LEARN.steps],
  curve: RUNS.curve[LEARN.steps],
}

/** The least-squares line of a set, in closed form (as 损失 derives it): where learning heads. */
export function leastSquares(ys: readonly number[]): Line {
  const xBar = XS.reduce((s, v) => s + v, 0) / N
  const yBar = ys.reduce((s, v) => s + v, 0) / N
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < N; i++) {
    sxy += (XS[i] - xBar) * (ys[i] - yBar)
    sxx += (XS[i] - xBar) ** 2
  }
  const w = sxy / sxx
  return { w, b: yBar - w * xBar }
}

/**
 * However the knobs are set, some point is at least this far (straight up or down) from the line: the smallest
 * possible largest gap over every line (the best line in the minimax sense). For lines this is exact without a
 * search: the minimax gap of a set equals the largest minimax gap of any three of its points (Chebyshev's
 * alternation), and for three points x_i < x_j < x_k it is half the vertical distance from the middle point to the
 * chord through the outer two. The tests check no line on a fine grid does better, and one line does as well.
 */
export function bestWorstGap(ys: readonly number[]): { gap: number; triple: [number, number, number] } {
  let best = { gap: 0, triple: [0, 1, 2] as [number, number, number] }
  for (let i = 0; i < N; i++)
    for (let j = i + 1; j < N; j++)
      for (let k = j + 1; k < N; k++) {
        const chord = ys[i] + ((ys[k] - ys[i]) * (XS[j] - XS[i])) / (XS[k] - XS[i])
        const gap = Math.abs(chord - ys[j]) / 2
        if (gap > best.gap) best = { gap, triple: [i, j, k] }
      }
  return best
}

/** The line that reaches the minimax gap: the chord of the outer two of the triple, shifted halfway to the middle. */
export function minimaxLine(ys: readonly number[]): Line {
  const { triple } = bestWorstGap(ys)
  const [i, j, k] = triple
  const w = (ys[k] - ys[i]) / (XS[k] - XS[i])
  const chordJ = ys[i] + w * (XS[j] - XS[i])
  const shift = (ys[j] - chordJ) / 2
  return { w, b: ys[i] - w * XS[i] + shift }
}

export const CURVE_GAP = bestWorstGap(DATASETS.curve.ys)

/** The data's x range, for 「数据外面」. */
export const X_SPAN = { min: Math.min(...XS), max: Math.max(...XS) } as const

/** The two data x values on either side of the probe. */
export const PROBE_NEIGHBOURS = {
  below: Math.max(...XS.filter((x) => x < PROBE_X)),
  above: Math.min(...XS.filter((x) => x > PROBE_X)),
} as const

/**
 * Many different sets of points learn the same two numbers: add to the y's any shift that averages to zero and is
 * uncorrelated with x, and the least-squares line does not move. The one used in the text is a parabola in x (both
 * ends up, the middle down), made uncorrelated with x by taking out its straight part (推导 D in the fact sheet).
 * Exported for the tests and the 细究.
 */
export function sameLineOtherData(): { ys: number[]; moved: number } {
  // a shift s with Σs = 0 and Σ s·(x − x̄) = 0: start from the parabola (x − x̄)² less its mean…
  const xBar = XS.reduce((s, v) => s + v, 0) / N
  const q = XS.map((x) => (x - xBar) ** 2)
  const qBar = q.reduce((s, v) => s + v, 0) / N
  // …which still correlates with x unless Σ(x − x̄)³ = 0, so take out its straight part
  const dx = XS.map((x) => x - xBar)
  const sxx = dx.reduce((s, v) => s + v * v, 0)
  const raw = q.map((v) => v - qBar)
  const c = raw.reduce((s, v, i) => s + v * dx[i], 0) / sxx
  const shift = raw.map((v, i) => v - c * dx[i])
  const ys = YS.map((y, i) => y + shift[i])
  return { ys, moved: Math.max(...shift.map(Math.abs)) }
}

