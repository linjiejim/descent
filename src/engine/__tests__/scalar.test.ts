/** Scalar autograd: values, graph export, step-by-step backward, and the little MLP. */
import { describe, expect, it } from "vitest"
import { moons } from "../data.ts"
import { rng } from "../rng.ts"
import { backwardSteps, ScalarMLP, traceGraph, Value } from "../scalar.ts"

describe("Value", () => {
  it("backprops the micrograd example correctly", () => {
    // L = (a·b + c) · f, with a = 2, b = −3, c = 10, f = −2
    const a = new Value(2, "a")
    const b = new Value(-3, "b")
    const c = new Value(10, "c")
    const f = new Value(-2, "f")
    const e = a.mul(b).named("e")
    const d = e.add(c).named("d")
    const L = d.mul(f).named("L")
    L.backward()
    expect(L.data).toBe(-8)
    expect([a.grad, b.grad, c.grad, f.grad, d.grad, e.grad]).toEqual([6, -4, -2, 4, -2, -2])
  })

  it("every op's derivative matches finite differences", () => {
    const fns: [string, (x: Value) => Value][] = [
      ["pow", (x) => x.pow(3)],
      ["exp", (x) => x.exp()],
      ["log", (x) => x.log()],
      ["tanh", (x) => x.tanh()],
      ["relu", (x) => x.relu()],
      ["sigmoid", (x) => x.sigmoid()],
      ["div/sub", (x) => x.sub(0.3).div(x.add(2))],
      ["reuse", (x) => x.mul(x).add(x.exp().mul(x))],
    ]
    for (const [name, fn] of fns) {
      for (const x0 of [0.7, 1.9]) {
        const x = new Value(x0)
        const y = fn(x)
        y.backward()
        const h = 1e-6
        const numeric = (fn(new Value(x0 + h)).data - fn(new Value(x0 - h)).data) / (2 * h)
        expect(x.grad, name).toBeCloseTo(numeric, 6)
      }
    }
  })

  it("accumulates through a value used twice (b = a + a gives db/da = 2)", () => {
    const a = new Value(3)
    const b = a.add(a)
    b.backward()
    expect(a.grad).toBe(2)
  })

  it("exports the graph with local derivatives and a topological order", () => {
    const x = new Value(2, "x")
    const w = new Value(-1.5, "w")
    const y = x.mul(w).named("y").tanh().named("out")
    y.backward()
    const g = traceGraph(y)
    expect(g.nodes).toHaveLength(4)
    expect(g.order.at(-1)).toBe(y.id)
    const pos = new Map(g.order.map((id, i) => [id, i]))
    for (const e of g.edges) expect(pos.get(e.from)!).toBeLessThan(pos.get(e.to)!)
    const xw = g.edges.find((e) => e.from === x.id)!
    expect(xw.localGrad).toBe(-1.5) // ∂(x·w)/∂x = w
    const node = (id: number) => g.nodes.find((n) => n.id === id)!
    expect(node(x.id).grad).toBeCloseTo(-1.5 * (1 - Math.tanh(-3) ** 2), 12)
  })

  it("backwardSteps replays backward one node at a time and ends where backward() ends", () => {
    const a = new Value(1.5, "a")
    const b = new Value(-0.5, "b")
    const out = a.mul(b).add(a.pow(2)).tanh()
    const steps = backwardSteps(out)
    const viaSteps = steps.at(-1)!.grads
    out.backward()
    expect(viaSteps[a.id]).toBeCloseTo(a.grad, 12)
    expect(viaSteps[b.id]).toBeCloseTo(b.grad, 12)
    // first step pushes from the root; every send is local × upstream
    expect(steps[0].node).toBe(out.id)
    for (const s of steps) for (const send of s.sends) expect(send.amount).toBeCloseTo(send.localGrad * send.upstream, 12)
  })
})

describe("ScalarMLP", () => {
  it("learns two moons (accuracy > 90% after 60 steps)", () => {
    const r = rng(42)
    const { points, labels } = moons(40, 0.1, r)
    const mlp = new ScalarMLP([2, 8, 8, 1], r)
    for (let i = 0; i < 60; i++) {
      const loss = mlp.loss(points, labels, 1e-4)
      loss.backward()
      mlp.step(0.5)
    }
    const correct = points.filter((p, i) => (mlp.forward(p)[0].data > 0 ? 1 : 0) === labels[i]).length
    expect(correct / points.length).toBeGreaterThan(0.9)
  })
})
