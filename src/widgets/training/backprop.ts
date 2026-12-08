/*
 * The network training/backprop takes apart: one input x, two hidden layers of two ReLU neurons each, one output,
 * squared error on a single example. 13 parameters, built from the engine's tensor ops (linear, relu, mse), so the
 * backward pass is the engine's own: Tensor.backward's loop (region `backward` in src/engine/tensor.ts), each op's
 * hand-written backward (`mse-backward`, `relu-backward`, `linear-backward` in src/engine/ops.ts).
 *
 * The step-through, the nudge experiment, the film and the lesson text all read their numbers from here.
 *
 *   x ──▶ h₁, h₂ (layer 1: z = a·x + c, h = ReLU(z))
 *     ──▶ g₁, g₂ (layer 2: z = v·h + d, g = ReLU(z))
 *     ──▶ ŷ      (output:  ŷ = w·g + e)
 *   L = (ŷ − y)²
 */
import { linear, mse, param, relu, rng, sgdStep, tensor, topoSort, type Tensor } from "@/engine"
import { fixed, sig } from "@/lab"

// ── the parameters ───────────────────────────────────────────────────────────

/** Where the starting weights come from: rng(SEED).uniform(−1.5, 1.5), rounded to two decimals, in PARAMS order. */
export const SEED = 327567

export type ParamId = "a1" | "a2" | "c1" | "c2" | "v11" | "v12" | "v21" | "v22" | "d1" | "d2" | "w1" | "w2" | "e"
export type NeuronId = "h1" | "h2" | "g1" | "g2" | "y"
export type Layer = 1 | 2 | 3

export interface ParamInfo {
  id: ParamId
  layer: Layer
  /** "weight": from `from` into `to`; "bias": `to`'s own. */
  kind: "weight" | "bias"
  /** The number it multiplies (weights only): "x", "h1"… */
  from?: "x" | "h1" | "h2" | "g1" | "g2"
  /** The neuron it belongs to. */
  to: NeuronId
}

/** In the order the seed fills them; v_jk is h_k → g_j, as the engine's W[j][k]. */
export const PARAMS: ParamInfo[] = [
  { id: "a1", layer: 1, kind: "weight", from: "x", to: "h1" },
  { id: "a2", layer: 1, kind: "weight", from: "x", to: "h2" },
  { id: "c1", layer: 1, kind: "bias", to: "h1" },
  { id: "c2", layer: 1, kind: "bias", to: "h2" },
  { id: "v11", layer: 2, kind: "weight", from: "h1", to: "g1" },
  { id: "v12", layer: 2, kind: "weight", from: "h2", to: "g1" },
  { id: "v21", layer: 2, kind: "weight", from: "h1", to: "g2" },
  { id: "v22", layer: 2, kind: "weight", from: "h2", to: "g2" },
  { id: "d1", layer: 2, kind: "bias", to: "g1" },
  { id: "d2", layer: 2, kind: "bias", to: "g2" },
  { id: "w1", layer: 3, kind: "weight", from: "g1", to: "y" },
  { id: "w2", layer: 3, kind: "weight", from: "g2", to: "y" },
  { id: "e", layer: 3, kind: "bias", to: "y" },
]
export const PARAM_COUNT = PARAMS.length

export type Params = Record<ParamId, number>

export function seeded(seed: number): Params {
  const r = rng(seed)
  const out = {} as Params
  for (const p of PARAMS) out[p.id] = Math.round(r.uniform(-1.5, 1.5) * 100) / 100
  return out
}

/** The untrained network both examples run through. */
export const START: Params = seeded(SEED)

// ── the examples ─────────────────────────────────────────────────────────────

export interface Example {
  x: number
  y: number
}
/** The step-through's and the nudge experiment's example: on it, h₂'s weighted sum is negative, so ReLU shuts it. */
export const EXAMPLE: Example = { x: 1, y: 1 }
/** The film's example: every hidden neuron is on, so both forks carry two non-zero shares. */
export const FILM_EXAMPLE: Example = { x: -1.2, y: 1 }
/** The learning rate of the one gradient-descent step at the end of the step-through and the film. */
export const LR = 0.1

// ── forward and backward on the engine ──────────────────────────────────────

const vec = (...v: number[]) => Float32Array.from(v)

/** The network as engine tensors, and the forward pass to the loss. */
export function build(p: Params, ex: Example) {
  const W1 = param(vec(p.a1, p.a2), [2, 1], "W1")
  const b1 = param(vec(p.c1, p.c2), [2], "b1")
  const W2 = param(vec(p.v11, p.v12, p.v21, p.v22), [2, 2], "W2")
  const b2 = param(vec(p.d1, p.d2), [2], "b2")
  const W3 = param(vec(p.w1, p.w2), [1, 2], "W3")
  const b3 = param(vec(p.e), [1], "b3")
  const x = tensor([ex.x], [1, 1])
  // #region backprop-forward
  const z1 = linear(x, W1, b1) // layer 1: weighted sums of h₁, h₂
  const h = relu(z1)
  const z2 = linear(h, W2, b2) // layer 2: weighted sums of g₁, g₂
  const g = relu(z2)
  const yhat = linear(g, W3, b3) // the output
  const loss = mse(yhat, [ex.y]) // (ŷ − y)²
  // #endregion
  return { W1, b1, W2, b2, W3, b3, x, z1, h, z2, g, yhat, loss }
}
type Built = ReturnType<typeof build>

/** The six ops, in the order the backward pass reaches them. */
export const OPS = ["loss", "out", "relu2", "layer2", "relu1", "layer1"] as const
export type Op = (typeof OPS)[number]
/** Which op made each tensor (the op's output). */
const OUTPUT_OF: Record<Op, keyof Built> = { loss: "loss", out: "yhat", relu2: "g", layer2: "z2", relu1: "h", layer1: "z1" }

/** Every number of one forward pass. */
export interface Forward {
  x: number
  y: number
  /** weighted sums z and outputs of the four hidden neurons */
  z: Record<"h1" | "h2" | "g1" | "g2", number>
  out: Record<"h1" | "h2" | "g1" | "g2", number>
  yhat: number
  loss: number
}

/** The gradient of the loss at every number of the network, as far as the backward pass has got. */
export interface Grads {
  yhat: number
  /** at each hidden neuron's output (after ReLU) */
  out: Record<"h1" | "h2" | "g1" | "g2", number>
  /** at each hidden neuron's weighted sum (before ReLU) */
  z: Record<"h1" | "h2" | "g1" | "g2", number>
  params: Params
}

function readForward(n: Built, ex: Example): Forward {
  return {
    x: ex.x,
    y: ex.y,
    z: { h1: n.z1.data[0], h2: n.z1.data[1], g1: n.z2.data[0], g2: n.z2.data[1] },
    out: { h1: n.h.data[0], h2: n.h.data[1], g1: n.g.data[0], g2: n.g.data[1] },
    yhat: n.yhat.data[0],
    loss: n.loss.data[0],
  }
}

const gr = (t: Tensor, i: number) => (t.grad ? t.grad[i] : 0)

function readGrads(n: Built): Grads {
  return {
    yhat: gr(n.yhat, 0),
    out: { h1: gr(n.h, 0), h2: gr(n.h, 1), g1: gr(n.g, 0), g2: gr(n.g, 1) },
    z: { h1: gr(n.z1, 0), h2: gr(n.z1, 1), g1: gr(n.z2, 0), g2: gr(n.z2, 1) },
    params: {
      a1: gr(n.W1, 0),
      a2: gr(n.W1, 1),
      c1: gr(n.b1, 0),
      c2: gr(n.b1, 1),
      v11: gr(n.W2, 0),
      v12: gr(n.W2, 1),
      v21: gr(n.W2, 2),
      v22: gr(n.W2, 3),
      d1: gr(n.b2, 0),
      d2: gr(n.b2, 1),
      w1: gr(n.W3, 0),
      w2: gr(n.W3, 1),
      e: gr(n.b3, 0),
    },
  }
}

/**
 * Tensor.backward(), one op at a time: the same loop as the engine's region `backward` (seed the loss with 1, walk
 * the sorted graph from the end, call each op's backward), with a snapshot of every gradient after each op runs.
 */
function backwardByOp(n: Built): { op: Op; grads: Grads }[] {
  const order = topoSort(n.loss)
  n.loss.g()[0] = 1
  const opOf = new Map<Tensor, Op>(OPS.map((op) => [n[OUTPUT_OF[op]] as Tensor, op]))
  const steps: { op: Op; grads: Grads }[] = []
  for (let i = order.length - 1; i >= 0; i--) {
    const fn = order[i].backwardFn
    if (!fn) continue
    fn()
    const op = opOf.get(order[i])
    if (!op) throw new Error("backprop: an op outside the six")
    steps.push({ op, grads: readGrads(n) })
  }
  return steps
}

export interface Run {
  params: Params
  forward: Forward
  /** the gradients after each op of the backward pass, in OPS order */
  steps: { op: Op; grads: Grads }[]
  /** the gradients when backward is done */
  grads: Grads
  /** one gradient-descent step: the new parameters and the forward pass on them */
  next: Params
  after: Forward
}

/** Forward, backward one op at a time, then one gradient-descent step at `lr` and the forward pass after it. */
export function runBackprop(ex: Example = EXAMPLE, p: Params = START, lr = LR): Run {
  const n = build(p, ex)
  const forward = readForward(n, ex)
  const steps = backwardByOp(n)
  if (steps.map((s) => s.op).join() !== OPS.join()) throw new Error(`backprop: ops ran as ${steps.map((s) => s.op).join()}`)
  const grads = steps[steps.length - 1].grads
  // the engine's sgd-step, over the parameters in PARAMS order
  const flat = Float32Array.from(PARAMS.map((q) => p[q.id]))
  // #region backprop-step
  sgdStep(flat, Float32Array.from(PARAMS.map((q) => grads.params[q.id])), lr) // every parameter: p ← p − lr × its gradient
  // #endregion
  const next = Object.fromEntries(PARAMS.map((q, i) => [q.id, flat[i]])) as Params
  const after = forwardOnly(ex, next)
  return { params: p, forward, steps, grads, next, after }
}

/** The forward pass alone. */
export function forwardOnly(ex: Example, p: Params): Forward {
  return readForward(build(p, ex), ex)
}

/** The loss with one parameter moved by `by`. */
export function lossWith(id: ParamId, by: number, ex: Example = EXAMPLE, p: Params = START): number {
  return forwardOnly(ex, { ...p, [id]: p[id] + by }).loss
}

export interface Nudge {
  id: ParamId
  by: number
  grad: number
  /** gradient × nudge: what the gradient says the loss will do */
  predicted: number
  /** what it does, from a second forward pass */
  actual: number
}

/** Move one parameter by `by`, run forward again, and compare with gradient × `by`. */
export function nudge(id: ParamId, by: number, ex: Example = EXAMPLE, p: Params = START): Nudge {
  const base = forwardOnly(ex, p).loss
  const grad = runBackprop(ex, p).grads.params[id]
  return { id, by, grad, predicted: grad * by, actual: lossWith(id, by, ex, p) - base }
}

/** The parameters whose partial is exactly 0 on this run (a shut ReLU, or a zero coming in). */
export function zeroParams(run: Run): ParamId[] {
  return PARAMS.filter((q) => run.grads.params[q.id] === 0).map((q) => q.id)
}

/** How far a shut neuron's bias must go up before its ReLU opens: minus its weighted sum. */
export const openAt = (run: Run, n: "h1" | "h2" | "g1" | "g2") => -run.forward.z[n]

/** The shares a hidden neuron's output gets back from each neuron above it (the fork), and their sum. */
export function forkShares(run: Run, k: 1 | 2) {
  const p = run.params
  const gz = run.grads.z
  const fromG1 = gz.g1 * (k === 1 ? p.v11 : p.v12)
  const fromG2 = gz.g2 * (k === 1 ? p.v21 : p.v22)
  return { fromG1, fromG2, sum: fromG1 + fromG2 }
}

// ── what it costs ────────────────────────────────────────────────────────────

/**
 * Forward passes needed to get every parameter's gradient by nudging (one-sided differences): one for the loss as
 * it is, one more per parameter.
 */
export const nudgePasses = (params: number) => params + 1

/**
 * Multiplications in this network's linear layers. Forward: one per weight. Backward: one per weight for its own
 * gradient (∂L/∂W = dyᵀ·x), and one per weight to pass the gradient down (∂L/∂x = dy·W), except in layer 1, whose
 * input x needs no gradient (the engine skips it).
 */
export function weightMultiplies() {
  const layers = [
    { weights: 2, passesDown: false },
    { weights: 4, passesDown: true },
    { weights: 2, passesDown: true },
  ]
  const forward = layers.reduce((s, l) => s + l.weights, 0)
  const backward = layers.reduce((s, l) => s + l.weights * (l.passesDown ? 2 : 1), 0)
  return { forward, backward }
}

// ── formatting: one set for the widgets, the film and the text ──────────────

/** Three decimals with a real minus sign. Exact zeros (a shut ReLU) print as 0. */
export const f3 = (v: number) => (v === 0 ? "0" : Math.abs(v) < 5e-4 ? "0.000" : fixed(v, 3))
/** A parameter's value as the seed gave it: two decimals. */
export const f2 = (v: number) => fixed(v, 2)
/** The loss: three significant figures. */
export const fLoss = (v: number) => sig(v, 3)
/** For TeX: an ASCII minus (KaTeX sets it as a minus sign). */
export const tex = (s: string) => s.replace(/−/g, "-")
