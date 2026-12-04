/**
 * Scalar autograd: one Value holds one number (the micrograd idea). Slow, but every step is visible,
 * so the "computation graph" and "backprop" lessons use it to walk through forward and backward one node at a time.
 *
 * Each operation records, at forward time, the local derivative of its output with respect to each input
 * (∂out/∂in). Backward is then the same two lines for every node: walk the graph in reverse topological
 * order and add `local × upstream` into each input's grad. Those local derivatives are what a UI shows on the edges.
 */
import type { Rng } from "./rng.ts"

let nextId = 0

export type ScalarOp = "" | "+" | "*" | "pow" | "exp" | "log" | "tanh" | "relu" | "sigmoid"

export class Value {
  readonly id: number
  data: number
  grad = 0
  /** what produced this value; "" for a leaf (an input or a parameter) */
  readonly op: ScalarOp
  readonly inputs: Value[]
  /** localGrads[i] = ∂this / ∂inputs[i], fixed at forward time */
  readonly localGrads: number[]
  label: string

  constructor(data: number, label = "", op: ScalarOp = "", inputs: Value[] = [], localGrads: number[] = []) {
    this.id = nextId++
    this.data = data
    this.label = label
    this.op = op
    this.inputs = inputs
    this.localGrads = localGrads
  }

  // #region value-ops
  add(other: Value | number): Value {
    const o = toValue(other)
    return new Value(this.data + o.data, "", "+", [this, o], [1, 1])
  }

  mul(other: Value | number): Value {
    const o = toValue(other)
    return new Value(this.data * o.data, "", "*", [this, o], [o.data, this.data])
  }

  pow(k: number): Value {
    return new Value(this.data ** k, "", "pow", [this], [k * this.data ** (k - 1)])
  }

  exp(): Value {
    const e = Math.exp(this.data)
    return new Value(e, "", "exp", [this], [e])
  }

  log(): Value {
    return new Value(Math.log(this.data), "", "log", [this], [1 / this.data])
  }

  tanh(): Value {
    const t = Math.tanh(this.data)
    return new Value(t, "", "tanh", [this], [1 - t * t])
  }

  relu(): Value {
    return new Value(Math.max(0, this.data), "", "relu", [this], [this.data > 0 ? 1 : 0])
  }

  sigmoid(): Value {
    const s = 1 / (1 + Math.exp(-this.data))
    return new Value(s, "", "sigmoid", [this], [s * (1 - s)])
  }
  // #endregion

  neg(): Value {
    return this.mul(-1)
  }
  sub(other: Value | number): Value {
    return this.add(toValue(other).neg())
  }
  div(other: Value | number): Value {
    return this.mul(toValue(other).pow(-1))
  }

  /** Give the node a name for the graph view; returns this so it chains. */
  named(label: string): Value {
    this.label = label
    return this
  }

  /** Backpropagate from this value: afterwards every node's grad is ∂this/∂node. */
  backward(): void {
    const order = topoOrder(this)
    for (const v of order) v.grad = 0
    // #region value-backward
    this.grad = 1
    for (let i = order.length - 1; i >= 0; i--) {
      const node = order[i]
      for (let j = 0; j < node.inputs.length; j++) {
        node.inputs[j].grad += node.localGrads[j] * node.grad
      }
    }
    // #endregion
  }
}

function toValue(x: Value | number): Value {
  return x instanceof Value ? x : new Value(x)
}

/** Inputs before the nodes that use them; the root is last. */
export function topoOrder(root: Value): Value[] {
  const order: Value[] = []
  const seen = new Set<Value>()
  // iterative DFS so deep graphs don't blow the stack
  const stack: [Value, boolean][] = [[root, false]]
  while (stack.length) {
    const [v, done] = stack.pop()!
    if (done) {
      order.push(v)
      continue
    }
    if (seen.has(v)) continue
    seen.add(v)
    stack.push([v, true])
    for (let i = v.inputs.length - 1; i >= 0; i--) if (!seen.has(v.inputs[i])) stack.push([v.inputs[i], false])
  }
  return order
}

export interface GraphNode {
  id: number
  label: string
  op: ScalarOp
  data: number
  grad: number
}

export interface GraphEdge {
  /** input node */
  from: number
  /** node that consumed it */
  to: number
  /** ∂to / ∂from */
  localGrad: number
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** node ids in topological order (forward order); backward goes through it in reverse */
  order: number[]
  root: number
}

/** A plain-data snapshot of the graph under `root` (current data and grads). */
export function traceGraph(root: Value): Graph {
  const order = topoOrder(root)
  const nodes = order.map((v) => ({ id: v.id, label: v.label, op: v.op, data: v.data, grad: v.grad }))
  const edges: GraphEdge[] = []
  for (const v of order) v.inputs.forEach((inp, i) => edges.push({ from: inp.id, to: v.id, localGrad: v.localGrads[i] }))
  return { nodes, edges, order: order.map((v) => v.id), root: root.id }
}

export interface BackwardStep {
  /** the node whose grad is being pushed to its inputs at this step */
  node: number
  /** what each incoming edge received: local × upstream */
  sends: { to: number; localGrad: number; upstream: number; amount: number }[]
  /** every node's grad after this step, keyed by id */
  grads: Record<number, number>
}

/**
 * Backward as a list of steps, for a UI to play one at a time. Runs backward on `root` for real
 * (so grads are left filled in) and records the state after each node.
 */
export function backwardSteps(root: Value): BackwardStep[] {
  const order = topoOrder(root)
  for (const v of order) v.grad = 0
  root.grad = 1
  const steps: BackwardStep[] = []
  for (let i = order.length - 1; i >= 0; i--) {
    const node = order[i]
    if (node.inputs.length === 0) continue
    const sends = node.inputs.map((inp, j) => {
      const amount = node.localGrads[j] * node.grad
      inp.grad += amount
      return { to: inp.id, localGrad: node.localGrads[j], upstream: node.grad, amount }
    })
    const grads: Record<number, number> = {}
    for (const v of order) grads[v.id] = v.grad
    steps.push({ node: node.id, sends, grads })
  }
  return steps
}

// ---------------------------------------------------------------------------------------------
// A small MLP made of Values, for 2-D point classification.

export class Neuron {
  readonly w: Value[]
  readonly b: Value
  readonly act: "tanh" | "relu" | "linear"

  constructor(nIn: number, act: "tanh" | "relu" | "linear", random: Rng) {
    // uniform(-1, 1) / sqrt(nIn): keeps tanh units out of saturation at the start
    const s = 1 / Math.sqrt(nIn)
    this.w = Array.from({ length: nIn }, (_, i) => new Value(random.uniform(-s, s), `w${i}`))
    this.b = new Value(0, "b")
    this.act = act
  }

  // #region neuron-forward
  forward(x: Value[]): Value {
    let z = this.b
    for (let i = 0; i < this.w.length; i++) z = z.add(this.w[i].mul(x[i]))
    if (this.act === "tanh") return z.tanh()
    if (this.act === "relu") return z.relu()
    return z
  }
  // #endregion

  parameters(): Value[] {
    return [...this.w, this.b]
  }
}

export class ScalarMLP {
  readonly layers: Neuron[][]

  /** sizes = [nIn, hidden..., nOut]; hidden layers use `act`, the last layer is linear (a logit). */
  constructor(sizes: number[], random: Rng, act: "tanh" | "relu" = "tanh") {
    this.layers = []
    for (let l = 0; l < sizes.length - 1; l++) {
      const last = l === sizes.length - 2
      this.layers.push(Array.from({ length: sizes[l + 1] }, () => new Neuron(sizes[l], last ? "linear" : act, random)))
    }
  }

  forward(x: (Value | number)[]): Value[] {
    let h = x.map(toValue)
    for (const layer of this.layers) h = layer.map((n) => n.forward(h))
    return h
  }

  parameters(): Value[] {
    return this.layers.flatMap((layer) => layer.flatMap((n) => n.parameters()))
  }

  /**
   * Mean binary cross-entropy (labels 0/1, one output logit) plus optional L2, on a batch of points.
   * Uses softplus form: log(1 + e^z) - y·z, written with Value ops so the whole thing backprops.
   */
  loss(points: [number, number][], labels: number[], l2 = 0): Value {
    let total = new Value(0)
    for (let i = 0; i < points.length; i++) {
      const z = this.forward(points[i])[0]
      // log(1 + e^z) - y z ; fine for |z| < ~30, which a tiny MLP stays within
      total = total.add(z.exp().add(1).log().sub(z.mul(labels[i])))
    }
    let loss = total.mul(1 / points.length)
    if (l2 > 0) {
      let sq = new Value(0)
      for (const p of this.parameters()) sq = sq.add(p.mul(p))
      loss = loss.add(sq.mul(l2))
    }
    return loss
  }

  // #region scalar-sgd-step
  step(lr: number): void {
    for (const p of this.parameters()) p.data -= lr * p.grad
  }
  // #endregion
}
