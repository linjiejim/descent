/**
 * The maths behind training/backprop (src/widgets/training/backprop.ts and its two experiments): the step-by-step
 * backward pass ends where the engine's own backward ends, the scalar engine's backwardSteps on the same network
 * agrees, every partial is the formula the lesson writes, and every number the text, the predict question and the
 * notes quote is the one the experiments show. Facts: docs/facts/training/backprop.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Value, backwardSteps, rng } from "@/engine"
import {
  EXAMPLE,
  FILM_EXAMPLE,
  LR,
  OPS,
  PARAMS,
  PARAM_COUNT,
  SEED,
  START,
  build,
  f3,
  forkShares,
  lossWith,
  nudge,
  nudgePasses,
  openAt,
  runBackprop,
  seeded,
  weightMultiplies,
  zeroParams,
  type Params,
  type Run,
} from "./backprop"
import { bpValue } from "./BackpropNumbers"
import { BackpropStepThrough } from "./BackpropStepThrough"
import { NUDGE, NudgeLab, fmtSmall, nudgeNote } from "./NudgeLab"

const lab = runBackprop(EXAMPLE)
const film = runBackprop(FILM_EXAMPLE)

/** The same network out of the scalar engine's Values, for an independent backward pass. */
function scalarNet(p: Params, x: number, y: number) {
  const P = Object.fromEntries(PARAMS.map((q) => [q.id, new Value(p[q.id], q.id)])) as Record<keyof Params, Value>
  const relu = (v: Value) => v.relu()
  const h1 = relu(P.a1.mul(x).add(P.c1))
  const h2 = relu(P.a2.mul(x).add(P.c2))
  const g1 = relu(P.v11.mul(h1).add(P.v12.mul(h2)).add(P.d1))
  const g2 = relu(P.v21.mul(h1).add(P.v22.mul(h2)).add(P.d2))
  const yhat = P.w1.mul(g1).add(P.w2.mul(g2)).add(P.e)
  const loss = yhat.sub(y).pow(2)
  return { P, loss, yhat }
}

describe("the network and its backward pass", () => {
  it("13 parameters from the seed, two decimals each, as the facts list them", () => {
    expect(PARAM_COUNT).toBe(13)
    expect(seeded(SEED)).toEqual(START)
    expect(START).toEqual({ a1: 0.23, a2: -0.95, c1: 0.45, c2: -0.08, v11: 0.3, v12: 0.34, v21: 0.86, v22: 1.4, d1: 0.46, d2: -0.35, w1: -0.78, w2: 0.39, e: 0.41 })
    // 8 weights (one per edge) and 5 biases (one per neuron)
    expect(PARAMS.filter((p) => p.kind === "weight").length).toBe(8)
    expect(PARAMS.filter((p) => p.kind === "bias").length).toBe(5)
    // and a different seed gives a different network
    expect(seeded(SEED + 1)).not.toEqual(START)
    expect(rng(SEED).uniform(-1.5, 1.5)).toBeCloseTo(0.23, 2)
  })

  it("runs the six ops in the order Tensor.backward reaches them, and ends where loss.backward() ends", () => {
    expect(lab.steps.map((s) => s.op)).toEqual([...OPS])
    for (const ex of [EXAMPLE, FILM_EXAMPLE]) {
      const n = build(START, ex)
      n.loss.backward()
      const r = runBackprop(ex)
      const engine = [...n.W1.grad!, ...n.b1.grad!, ...n.W2.grad!, ...n.b2.grad!, ...n.W3.grad!, ...n.b3.grad!]
      const mine = ["a1", "a2", "c1", "c2", "v11", "v12", "v21", "v22", "d1", "d2", "w1", "w2", "e"].map((id) => r.grads.params[id as keyof Params])
      expect(mine).toEqual(engine)
    }
  })

  it("the scalar engine's backwardSteps on the same network gives the same partials", () => {
    for (const [ex, r] of [
      [EXAMPLE, lab],
      [FILM_EXAMPLE, film],
    ] as const) {
      const { P, loss, yhat } = scalarNet(START, ex.x, ex.y)
      const steps = backwardSteps(loss)
      const last = steps[steps.length - 1].grads
      expect(yhat.data).toBeCloseTo(r.forward.yhat, 5)
      expect(loss.data).toBeCloseTo(r.forward.loss, 5)
      for (const q of PARAMS) expect(last[P[q.id].id], q.id).toBeCloseTo(r.grads.params[q.id], 5)
    }
  })

  it("every partial is the formula the lesson writes (∂L/∂ŷ = 2(ŷ − y), weight = partial × input, sum over the fork, ReLU slope 1 or 0)", () => {
    for (const r of [lab, film]) {
      const f = r.forward
      const g = r.grads
      const p = r.params
      const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 5)
      close(g.yhat, 2 * (f.yhat - f.y))
      close(g.params.w1, g.yhat * f.out.g1)
      close(g.params.w2, g.yhat * f.out.g2)
      close(g.params.e, g.yhat)
      close(g.out.g1, g.yhat * p.w1)
      close(g.out.g2, g.yhat * p.w2)
      for (const n of ["g1", "g2", "h1", "h2"] as const) close(g.z[n], g.out[n] * (f.z[n] > 0 ? 1 : 0))
      close(g.params.v11, g.z.g1 * f.out.h1)
      close(g.params.v12, g.z.g1 * f.out.h2)
      close(g.params.v21, g.z.g2 * f.out.h1)
      close(g.params.v22, g.z.g2 * f.out.h2)
      close(g.out.h1, g.z.g1 * p.v11 + g.z.g2 * p.v21)
      close(g.out.h2, g.z.g1 * p.v12 + g.z.g2 * p.v22)
      close(g.params.a1, g.z.h1 * f.x)
      close(g.params.c1, g.z.h1)
      close(g.params.a2, g.z.h2 * f.x)
      close(g.params.c2, g.z.h2)
    }
  })

  it("a partial says what a small nudge does (centred differences agree to 1e-3)", () => {
    for (const r of [lab, film]) {
      const ex = { x: r.forward.x, y: r.forward.y }
      for (const q of PARAMS) {
        const e = 1e-3
        const num = (lossWith(q.id, e, ex) - lossWith(q.id, -e, ex)) / (2 * e)
        expect(num, q.id).toBeCloseTo(r.grads.params[q.id], 3)
      }
    }
  })
})

describe("the experiment's example (input 1, answer 1): the numbers the text and the predict question quote", () => {
  const f = lab.forward
  const g = lab.grads
  it("forward: 预测 −0.016，损失 1.033，h₂ 的加权和 −1.030，ReLU 关掉它", () => {
    expect(EXAMPLE).toEqual({ x: 1, y: 1 })
    expect(f3(f.yhat)).toBe("−0.016")
    expect(f3(f.loss)).toBe("1.033")
    expect(f3(f.z.h2)).toBe("−1.030")
    expect(f.out.h2).toBe(0)
    for (const n of ["h1", "g1", "g2"] as const) expect(f.z[n]).toBeGreaterThan(0)
  })

  it("backward: the partials the step-through's notes and the text name", () => {
    expect(f3(g.yhat)).toBe("−2.033")
    expect(f3(g.z.g1)).toBe("1.586")
    expect(f3(g.z.g2)).toBe("−0.793")
    const fork1 = forkShares(lab, 1)
    expect([f3(fork1.fromG1), f3(fork1.fromG2), f3(fork1.sum)]).toEqual(["0.476", "−0.682", "−0.206"])
    expect(fork1.sum).toBeCloseTo(g.out.h1, 6)
    const fork2 = forkShares(lab, 2)
    expect([f3(fork2.fromG1), f3(fork2.fromG2), f3(fork2.sum)]).toEqual(["0.539", "−1.110", "−0.571"])
    // the partial reaches h₂'s output, and its ReLU stops it
    expect(g.out.h2).not.toBe(0)
    expect(g.z.h2).toBe(0)
    expect(f3(g.params.a1)).toBe("−0.206")
  })

  it("the predict question: exactly a₂, c₂ (shut ReLU) and v₁₂, v₂₂ (zero coming in) have partial 0", () => {
    expect(zeroParams(lab)).toEqual(["a2", "c2", "v12", "v22"])
    expect(bpValue("zeroCount")).toBe("4")
    // and on the film's example, where h₂ is open, none is
    expect(zeroParams(film)).toEqual([])
  })

  it("one step at learning rate 0.1: 预测 0.499，损失 1.033 → 0.251; the four with partial 0 don't move", () => {
    expect(LR).toBe(0.1)
    expect(f3(lab.after.yhat)).toBe("0.499")
    expect(f3(lab.after.loss)).toBe("0.251")
    for (const id of zeroParams(lab)) expect(lab.next[id]).toBeCloseTo(START[id], 6)
  })

  it("the nudge numbers: a₁ by 0.01 agrees, by 1 it does not; c₂ does nothing until 1.03, then the loss moves", () => {
    const small = nudge("a1", 0.01)
    expect(fmtSmall(small.predicted)).toBe("−0.00206")
    expect(fmtSmall(small.actual)).toBe("−0.00206")
    const big = nudge("a1", 1)
    expect(f3(big.predicted)).toBe("−0.206")
    expect(f3(big.actual)).toBe("−0.196")
    expect(f3(openAt(lab, "h2"))).toBe("1.030")
    expect(bpValue("c2Open")).toBe("1.03")
    for (const by of [-1.5, -0.5, 0.5, 1, 1.02]) expect(nudge("c2", by).actual).toBe(0)
    expect(f3(nudge("c2", 1.5).actual)).toBe("−0.251")
    // the slider reaches past the point where h₂ opens
    expect(NUDGE.max).toBeGreaterThan(openAt(lab, "h2"))
  })

  it("the notes say agree / drift / nothing / opened where they should", () => {
    expect(nudgeNote("a1", 0.01).tone).toBe("good")
    expect(nudgeNote("a1", 1).tone).toBe("warn")
    expect(nudgeNote("c2", 1).tone).toBe("good")
    expect(nudgeNote("c2", 1).text).toContain("h₂ 关着")
    expect(nudgeNote("c2", 1.5).tone).toBe("warn")
    expect(nudgeNote("c2", 1.5).text).toContain("ReLU 打开")
    expect(nudgeNote("v12", 1.5).text).toContain("进来的数是 0")
    expect(nudgeNote("a1", 0).tone).toBe("neutral")
  })
})

describe("the film's example (input −1.2, answer 1)", () => {
  const f = film.forward
  const g = film.grads
  it("预测 0.23，损失 0.59，出口的偏导 2 × (0.23 − 1) ≈ −1.54; every hidden neuron open", () => {
    expect(FILM_EXAMPLE).toEqual({ x: -1.2, y: 1 })
    expect(f.yhat.toFixed(2)).toBe("0.23")
    expect(f.loss.toFixed(2)).toBe("0.59")
    expect(g.yhat.toFixed(2)).toBe("-1.54")
    expect((2 * (0.23 - 1)).toFixed(2)).toBe("-1.54")
    for (const n of ["h1", "h2", "g1", "g2"] as const) expect(f.z[n]).toBeGreaterThan(0.15)
  })

  it("the fork at h₁: 0.36 + (−0.52) = −0.16", () => {
    const fork = forkShares(film, 1)
    expect(fork.fromG1.toFixed(2)).toBe("0.36")
    expect(fork.fromG2.toFixed(2)).toBe("-0.52")
    expect(fork.sum.toFixed(2)).toBe("-0.16")
    expect((0.36 - 0.52).toFixed(2)).toBe("-0.16")
  })

  it("one step at 0.1: 损失 0.59 → under 0.01", () => {
    expect(film.after.loss).toBeLessThan(0.01)
    expect(film.after.loss).toBeGreaterThan(0.005)
  })
})

describe("what it costs", () => {
  it("nudging one by one: 13 parameters → 14 passes, a million → 1,000,001", () => {
    expect(nudgePasses(13)).toBe(14)
    expect(nudgePasses(1_000_000)).toBe(1_000_001)
    expect(bpValue("passes")).toBe("14")
  })
  it("the linear layers' multiplications: forward 8, backward 14, together 2.75 times the forward", () => {
    expect(weightMultiplies()).toEqual({ forward: 8, backward: 14 })
    expect(bpValue("mulRatio")).toBe("2.75")
  })
})

describe("numbers on screen round one way only", () => {
  it("no number the experiments print at three decimals sits on a half (so a hand check can't round it the other way)", () => {
    const nums = (r: Run) => {
      const out = [r.forward.yhat, r.forward.loss, ...Object.values(r.forward.z), r.after.loss, r.after.yhat, ...Object.values(r.next)]
      for (const s of r.steps) out.push(s.grads.yhat, ...Object.values(s.grads.out), ...Object.values(s.grads.z), ...Object.values(s.grads.params))
      return out
    }
    for (const v of [...nums(lab), ...nums(film)]) {
      const k = Math.abs(v) * 1000
      expect(Math.abs(k - Math.floor(k) - 0.5), String(v)).toBeGreaterThan(2e-3)
    }
  })
})

describe("the experiments render at every step and every extreme", () => {
  it("the step-through: all eight steps, no NaN", () => {
    const { container } = render(<BackpropStepThrough />)
    for (let i = 0; i < 8; i++) {
      expect(container.innerHTML, `step ${i + 1}`).not.toMatch(/NaN|undefined|Infinity/)
      fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    }
    expect(container.textContent).toContain("0.251")
    cleanup()
  }, 30000)

  it("the nudge experiment: every parameter, the slider at both ends", () => {
    const { container } = render(<NudgeLab />)
    const slider = container.querySelector<HTMLInputElement>("input[type=range]")!
    for (const b of container.querySelectorAll<SVGGElement>('[role="button"][aria-label^="选 "]')) {
      fireEvent.click(b)
      for (const value of [slider.min, slider.max, "0"]) {
        fireEvent.change(slider, { target: { value } })
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
    expect(container.querySelectorAll('[role="button"][aria-label^="选 "]').length).toBe(PARAM_COUNT)
    cleanup()
  }, 30000)
})
