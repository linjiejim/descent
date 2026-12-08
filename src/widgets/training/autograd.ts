/*
 * training/autograd: the one calculation the lesson takes apart. A single neuron on one data point and its squared
 * error, built from the engine's scalar Values, so the engine records the computational graph while it computes;
 * then the engine's own backwardSteps walks it backward. The step-through, the check by nudging, the numbers the text
 * quotes and the film all read from here, nothing typed in.
 *
 * The neuron: ŷ = tanh(w·x + b), the error e = ŷ − y, the loss L = e² (or, written the other way, e × e).
 */
import { Value, backwardSteps, traceGraph, type BackwardStep, type Graph, type GraphEdge, type GraphNode } from "@/engine"

/** The data point and the two parameters. x = 2, target y = 1; the neuron starts at w = 0.5, b = −0.5. */
export const NEURON = { x: 2, w: 0.5, b: -0.5, y: 1 } as const
export type NeuronPoint = { x: number; w: number; b: number; y: number }

/** How the square is written: e² (one edge into a power) or e × e (the same e on both edges of a multiply). */
export type SquareForm = "pow" | "mul"

// #region neuron-graph
export function neuronLoss(p: NeuronPoint, square: SquareForm) {
  const x = new Value(p.x, "x")
  const w = new Value(p.w, "w")
  const b = new Value(p.b, "b")
  const negY = new Value(-p.y, "−y") // 加上 −y，就是减去目标
  const wx = w.mul(x).named("wx")
  const z = wx.add(b).named("z")
  const yhat = z.tanh().named("ŷ")
  const e = yhat.add(negY).named("e")
  const L = (square === "pow" ? e.pow(2) : e.mul(e)).named("L")
  return { x, w, b, negY, wx, z, yhat, e, L }
}
// #endregion

export type NodeKey = "x" | "w" | "b" | "negY" | "wx" | "z" | "yhat" | "e" | "L"
export const NODE_KEYS: NodeKey[] = ["w", "x", "wx", "b", "z", "yhat", "negY", "e", "L"]
/** The nodes the forward pass computes, in the order the engine computes them. */
export const OP_KEYS: NodeKey[] = ["wx", "z", "yhat", "e", "L"]
/** The leaves: two parameters, the input and the (negated) target. */
export const PARAM_KEYS: NodeKey[] = ["w", "b"]

export interface AutogradRun {
  square: SquareForm
  /** The graph after the backward pass: every node's value and gradient, every edge's local derivative. */
  graph: Graph
  /** node id by key */
  id: Record<NodeKey, number>
  /** key by node id */
  key: Record<number, NodeKey>
  node: Record<NodeKey, GraphNode>
  /** The op nodes in the engine's forward (topological) order. */
  forward: NodeKey[]
  /** The engine's backward pass, one step per op node, last node first. */
  backward: BackwardStep[]
}

/** Build the neuron's graph with the engine, then run the engine's backward on it. */
export function runAutograd(square: SquareForm = "pow", p: NeuronPoint = NEURON): AutogradRun {
  const v = neuronLoss(p, square)
  const backward = backwardSteps(v.L)
  const graph = traceGraph(v.L)
  const id = Object.fromEntries(NODE_KEYS.map((k) => [k, v[k].id])) as Record<NodeKey, number>
  const key = Object.fromEntries(NODE_KEYS.map((k) => [v[k].id, k])) as Record<number, NodeKey>
  const node = Object.fromEntries(NODE_KEYS.map((k) => [k, graph.nodes.find((n) => n.id === id[k])!])) as Record<NodeKey, GraphNode>
  const forward = graph.order.map((n) => key[n]).filter((k) => OP_KEYS.includes(k))
  return { square, graph, id, key, node, forward, backward }
}

/** The edges into a node, in the order of its inputs. */
export function edgesInto(run: AutogradRun, k: NodeKey): (GraphEdge & { fromKey: NodeKey })[] {
  return run.graph.edges.filter((e) => e.to === run.id[k]).map((e) => ({ ...e, fromKey: run.key[e.from] }))
}

/** The loss alone, for a nudged point: the same engine forward, no backward. */
export function lossAt(p: NeuronPoint, square: SquareForm = "pow"): number {
  return neuronLoss(p, square).L.data
}

/** The gradient the engine's backward gives for a parameter. */
export function machineGrad(param: "w" | "b", square: SquareForm = "pow", p: NeuronPoint = NEURON): number {
  return runAutograd(square, p).node[param].grad
}

/** Nudge one parameter by h and see how much the loss moves: (L(p + h) − L(p)) / h, a forward difference. */
export function nudged(param: "w" | "b", h: number, p: NeuronPoint = NEURON): number {
  const moved = { ...p, [param]: p[param] + h }
  return (lossAt(moved) - lossAt(p)) / h
}

/** How far the nudged estimate is from the engine's gradient, relative to the gradient. */
export function relError(param: "w" | "b", h: number, p: NeuronPoint = NEURON): number {
  const exact = machineGrad(param, "pow", p)
  return Math.abs(nudged(param, h, p) - exact) / Math.abs(exact)
}

/** The nudge experiment's range: h from 10⁻¹ down to 10⁻¹⁵. */
export const H_MAX = 1e-1
export const H_MIN = 1e-15
/** The step the experiment starts at. */
export const H_DEFAULT = 1e-3

/** Relative error across the range, every quarter decade, for the plot (a floor keeps an exact hit on a log axis). */
export const ERROR_FLOOR = 1e-17
export function errorCurve(param: "w" | "b", p: NeuronPoint = NEURON): [number, number][] {
  const out: [number, number][] = []
  for (let k = Math.log10(H_MAX) * 4; k >= Math.log10(H_MIN) * 4 - 1e-9; k--) {
    const h = 10 ** (k / 4)
    out.push([h, Math.max(ERROR_FLOOR, relError(param, h, p))])
  }
  return out.reverse()
}

/** The h on the quarter-decade grid where the estimate comes closest. */
export function bestH(param: "w" | "b", p: NeuronPoint = NEURON): { h: number; err: number } {
  return errorCurve(param, p).reduce((best, [h, err]) => (err < best.err ? { h, err } : best), { h: H_MAX, err: Infinity })
}

/** The film's fork: y = a + a with a = 3. Both edges into the add carry a local derivative of 1; a's gradient is their sum. */
export const FORK_A = 3
export function fork(aValue = FORK_A) {
  const a = new Value(aValue, "a")
  const y = a.add(a).named("y")
  const steps = backwardSteps(y)
  return { a: a.data, y: y.data, sends: steps[0].sends.map((s) => s.amount), grad: a.grad, localGrads: y.localGrads }
}
