import { dot } from "@/engine"

/*
 * The arithmetic of neurons/neuron, in one place. The two experiments, the numbers the lesson text quotes and the
 * film all call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * A neuron: multiply each input by its weight, add the products and the bias (the weighted sum, z = w·x + b: a dot
 * product plus one number, the engine's `dot`), then pass z through a gate (the activation function). Its output
 * depends on the input only through z. For the lesson's three gates the output is above the gate's value at 0 exactly
 * when z > 0 (step 1 > 0, sigmoid > 0.5, ReLU > 0): that is what `says` reads, and why the line z = 0 is the one
 * boundary whatever the gate.
 */

export type Vec = number[]

export { dot }

/** The gates. `none` is the experiment-one switch with the gate taken out: the output is the weighted sum itself. */
export type Gate = "none" | "step" | "sigmoid" | "relu"

/** 阶跃: 1 when the weighted sum is above 0, else 0. */
export const step = (z: number) => (z > 0 ? 1 : 0)

/** sigmoid: 1 / (1 + e^−z), between 0 and 1, 0.5 at z = 0. Written so a very large |z| is 0 or 1, never NaN. */
export function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z))
  const e = Math.exp(z)
  return e / (1 + e)
}

/** ReLU: negatives become 0, positives pass unchanged. */
export const relu = (z: number) => Math.max(0, z)

export const GATES: Record<Gate, { label: string; f: (z: number) => number }> = {
  none: { label: "不过门", f: (z) => z },
  step: { label: "阶跃", f: step },
  sigmoid: { label: "sigmoid", f: sigmoid },
  relu: { label: "ReLU", f: relu },
}

/** The three gates of the lesson, in the order the film and the experiments name them. */
export const THREE_GATES: Exclude<Gate, "none">[] = ["step", "sigmoid", "relu"]

export const gate = (g: Gate, z: number) => GATES[g].f(z)

/** The weighted sum: each input times its weight, added up, plus the bias (a dot product plus one number). Plain arithmetic, no rounding. */
export const weightedSum = (w: Vec, x: Vec, b: number) => dot(w, x) + b

/**
 * The weighted sum at a corner (each input 0 or 1) for slider settings (tenths): done in whole tenths, so a sum that
 * is 0 on paper is exactly 0 (not 5.5e-17), and the gate, the verdict and the table agree on which corners lie on
 * the line. Only for the sliders' four corners; any other point goes through `weightedSum`.
 */
export const cornerSum = (w: Vec, x: Vec, b: number) => (w.reduce((s, wi, i) => s + Math.round(wi * 10) * x[i], Math.round(b * 10))) / 10

/** Each input times its weight, before they are added: the terms of the weighted sum. */
export const products = (w: Vec, x: Vec) => w.map((wi, i) => wi * x[i])

/** The neuron's answer, yes (1) or no (0): the weighted sum is above 0. The same for all three gates (see top). */
export const says = (z: number): 0 | 1 => (z > 0 ? 1 : 0)

export interface Fired {
  z: number
  out: number
  says: 0 | 1
}

/** A neuron on one of the sliders' corners (see `cornerSum`). */
export function fire(w: Vec, b: number, g: Gate, x: Vec): Fired {
  const z = cornerSum(w, x, b)
  return { z, out: gate(g, z), says: says(z) }
}

// ── experiment two: four corners and three targets ──────────────────────────
/** The four input pairs, each input 0 or 1. */
export const CORNERS: Vec[] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
]

export type Target = "and" | "or" | "xor"

/** What each corner should be, in CORNERS' order. */
export const TARGETS: Record<Target, { label: string; rule: string; want: (0 | 1)[] }> = {
  and: { label: "与", rule: "两个都是 1，才是 1", want: [0, 0, 0, 1] },
  or: { label: "或", rule: "至少一个是 1，就是 1", want: [0, 1, 1, 1] },
  xor: { label: "异或", rule: "恰好一个是 1，才是 1", want: [0, 1, 1, 0] },
}

/** How many of the four corners the neuron gets right on a target (by `says`, so the gate makes no difference). */
export function score(w: Vec, b: number, target: Target): number {
  const want = TARGETS[target].want
  return CORNERS.reduce((n, x, i) => n + (says(cornerSum(w, x, b)) === want[i] ? 1 : 0), 0)
}

/** The most corners of 异或 one neuron gets right: 3 (推导 in docs/facts/neurons/neuron.md; the tests try every slider setting). */
export const XOR_BEST = 3

/** The sliders of experiment two: each weight and the bias from −3 to 3, a step of 0.1. */
export const W_RANGE = 3
export const W_STEP = 0.1
/** Experiment two opens on 与 with the weights and bias that make 或: two corners wrong, to be fixed. */
export const START2 = { w: [1, 1] as Vec, b: -0.5, gate: "sigmoid" as Gate, target: "and" as Target }

/** Snap to the slider grid (and turn −0 into 0). */
export const snap = (v: number, step = W_STEP) => {
  const s = Math.round(v / step) * step
  const r = Math.round(s * 1e6) / 1e6
  return r === 0 ? 0 : r
}

/** Every setting of the sliders of experiment two, for the tests: 61³ of them. */
export function* sliderSettings(): Generator<{ w: Vec; b: number }> {
  const n = Math.round(W_RANGE / W_STEP)
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) yield { w: [snap(i * W_STEP), snap(j * W_STEP)], b: snap(k * W_STEP) }
}

/** The most corners any slider setting gets right on a target. */
export function bestOnSliders(target: Target): number {
  let best = 0
  for (const { w, b } of sliderSettings()) best = Math.max(best, score(w, b, target))
  return best
}

// ── the boundary in the plane ───────────────────────────────────────────────
export interface Box {
  x: [number, number]
  y: [number, number]
}

/**
 * The part of the line w·x + b = 0 inside the box, as two end points; null when the weights are both 0 (the weighted
 * sum is the bias everywhere: no line) or the line misses the box.
 */
export function boundary(w: Vec, b: number, box: Box): [Vec, Vec] | null {
  const [w1, w2] = w
  if (w1 === 0 && w2 === 0) return null
  const pts: Vec[] = []
  const add = (p: Vec) => {
    if (p[0] < box.x[0] - 1e-9 || p[0] > box.x[1] + 1e-9 || p[1] < box.y[0] - 1e-9 || p[1] > box.y[1] + 1e-9) return
    if (pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)) return
    pts.push(p)
  }
  if (w2 !== 0) for (const x of box.x) add([x, -(b + w1 * x) / w2])
  if (w1 !== 0) for (const y of box.y) add([-(b + w2 * y) / w1, y])
  if (pts.length < 2) return null
  // the two points farthest apart (a line through a corner can add the same point twice)
  let best: [Vec, Vec] = [pts[0], pts[1]]
  let d = -1
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const dd = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
      if (dd > d) {
        d = dd
        best = [pts[i], pts[j]]
      }
    }
  return best
}

/** The point of the line w·x + b = 0 nearest the origin: −b·w / |w|². null when both weights are 0. */
export function footOfOrigin(w: Vec, b: number): Vec | null {
  const n2 = dot(w, w)
  if (n2 === 0) return null
  return [(-b * w[0]) / n2, (-b * w[1]) / n2]
}

/** The weighted sum's smallest and largest value over a box (at two of its corners: it changes in a straight line). */
export function zRange(w: Vec, b: number, box: Box): [number, number] {
  const zs = [box.x[0], box.x[1]].flatMap((x) => [box.y[0], box.y[1]].map((y) => weightedSum(w, [x, y], b)))
  return [Math.min(...zs), Math.max(...zs)]
}

// ── experiment one: one input ───────────────────────────────────────────────
/** Experiment one's sliders: the weight and the bias from −4 to 4, the input drawn from −3 to 3. */
export const ONE = { range: 4, step: 0.1, x: [-3, 3] as [number, number], start: { w: 2, b: -2, gate: "sigmoid" as Gate } }

/** Where the weighted sum w·x + b of one input is 0: x = −b / w. null when w is 0 (it is b everywhere). */
export const threshold = (w: number, b: number): number | null => (w === 0 ? null : -b / w === 0 ? 0 : -b / w)

/** How far x has to go for a sigmoid gate to climb from 0.1 to 0.9: 2 ln 9 / |w|. null when w is 0. */
export const sigmoidWidth = (w: number): number | null => (w === 0 ? null : (2 * Math.log(9)) / Math.abs(w))

// ── the worked example the film and the text use ───────────────────────────
/** 与 by one neuron: both weights 1, bias −1.5. The film's arithmetic is the input (1, 0). */
export const AND_W: Vec = [1, 1]
export const AND_B = -1.5
export const EXAMPLE_X: Vec = [1, 0]
/** 或 by the same weights, the bias moved: −0.5. */
export const OR_B = -0.5
/** The scaling quiz: the 与 neuron with its weights and bias times 10. */
export const SCALE = 10
