/**
 * The engine against PyTorch. Fixtures come from scripts/reference/make_fixtures.py (see there for how to
 * regenerate); this test only reads them.
 */
import { describe, expect, it } from "vitest"
import gptFixture from "../__fixtures__/gpt.json"
import optimFixture from "../__fixtures__/optim.json"
import { GPT, type GPTConfig } from "../gpt.ts"
import { AdamW, SGD } from "../optim.ts"
import { rng } from "../rng.ts"
import { noGrad, param } from "../tensor.ts"

type Dict = Record<string, number[]>
const fx = gptFixture as unknown as {
  config: GPTConfig
  B: number
  T: number
  adamw: { lr: number; beta1: number; beta2: number; eps: number; weightDecay: number }
  names: string[]
  idx: number[]
  targets: number[]
  weights: Dict
  logits: number[]
  loss: number
  att0: number[]
  grads: Dict
  afterStep1: Dict
  lossBeforeStep2: number
  afterStep2: Dict
}

/** max |a − b| and the largest |b| (to read the error against the size of the numbers) */
function maxErr(a: ArrayLike<number>, b: ArrayLike<number>): { abs: number; scale: number } {
  expect(a.length).toBe(b.length)
  let abs = 0
  let scale = 0
  for (let i = 0; i < a.length; i++) {
    abs = Math.max(abs, Math.abs(a[i] - b[i]))
    scale = Math.max(scale, Math.abs(b[i]))
  }
  return { abs, scale }
}

function loaded(): GPT {
  const m = new GPT(fx.config, rng(0))
  m.loadStateDict(fx.weights)
  return m
}

describe("GPT matches PyTorch", () => {
  it("uses the same parameter names, in the same order", () => {
    expect([...loaded().params.keys()]).toEqual(fx.names)
  })

  it("logits and loss", () => {
    const m = loaded()
    const { logits, loss } = noGrad(() => m.forward(fx.idx, fx.B, fx.T, { targets: fx.targets }))
    const e = maxErr(logits.data, fx.logits)
    expect(e.abs, `max |Δlogit| ${e.abs} (logits up to ${e.scale})`).toBeLessThan(2e-5)
    expect(Math.abs(loss!.item() - fx.loss)).toBeLessThan(2e-6)
  })

  it("layer-0 attention weights", () => {
    const m = loaded()
    const { trace } = noGrad(() => m.forward(fx.idx, fx.B, fx.T, { trace: true }))
    const e = maxErr(trace!.layers[0].att, fx.att0)
    expect(e.abs).toBeLessThan(2e-6)
  })

  it("gradient of every parameter", () => {
    const m = loaded()
    const { loss } = m.forward(fx.idx, fx.B, fx.T, { targets: fx.targets })
    loss!.backward()
    for (const name of fx.names) {
      const g = m.params.get(name)!.grad!
      const e = maxErr(g, fx.grads[name])
      // float32 sums in a different order: allow a few ulps of the largest gradient in the tensor
      expect(e.abs, `${name}: max |Δgrad| ${e.abs}, grads up to ${e.scale}`).toBeLessThan(1e-6 + 1e-4 * e.scale)
    }
  })

  it("parameters after one and two AdamW steps (nanoGPT weight-decay groups)", () => {
    const m = loaded()
    const { lr, beta1, beta2, eps, weightDecay } = fx.adamw
    const opt = new AdamW(m.paramGroups(weightDecay), { lr, beta1, beta2, eps })
    // The key bias of c_attn has a true gradient of exactly 0 (it adds the same q·b to every score in a row,
    // and softmax ignores that). Both sides compute rounding noise of ~1e-9 there, and Adam divides by its own
    // size, so those entries move by ±lr in a direction neither side can reproduce. They are left out.
    const C = fx.config.nEmbd
    const isNoise = (name: string, i: number) => name.endsWith("attn.c_attn.bias") && i >= C && i < 2 * C
    let skipped = 0
    for (const [k, expected] of [[1, fx.afterStep1], [2, fx.afterStep2]] as const) {
      const { loss } = m.forward(fx.idx, fx.B, fx.T, { targets: fx.targets })
      if (k === 2) expect(Math.abs(loss!.item() - fx.lossBeforeStep2)).toBeLessThan(2e-5)
      opt.zeroGrad()
      loss!.backward()
      opt.step()
      for (const name of fx.names) {
        const ours = m.params.get(name)!.data
        let worst = 0
        expected[name].forEach((v, i) => {
          if (isNoise(name, i)) {
            if (k === 1) skipped++
            return
          }
          worst = Math.max(worst, Math.abs(ours[i] - v))
        })
        // one Adam step moves a parameter by up to ~lr; the error is judged against that step size
        expect(worst, `step ${k} ${name}: max |Δp| ${worst}`).toBeLessThan(lr * 1e-3)
      }
    }
    expect(skipped).toBe(fx.config.nLayer * C)
  })

  it("the key-bias gradient really is ~0 on both sides", () => {
    const C = fx.config.nEmbd
    for (let l = 0; l < fx.config.nLayer; l++) {
      const g = fx.grads[`transformer.h.${l}.attn.c_attn.bias`]
      for (let i = C; i < 2 * C; i++) expect(Math.abs(g[i])).toBeLessThan(1e-6)
    }
  })
})

describe("optimizers match PyTorch over 3 steps", () => {
  const o = optimFixture as unknown as {
    p0: number[]
    grads: number[][]
    [run: string]: unknown
  }
  const run = (name: string, make: (p: ReturnType<typeof param>, opts: Record<string, number>) => { step(): void }) => {
    const { options, steps } = o[name] as { options: Record<string, number>; steps: number[][] }
    const p = param(Float32Array.from(o.p0), [o.p0.length])
    const opt = make(p, options)
    steps.forEach((expected, i) => {
      p.grad = Float32Array.from(o.grads[i])
      opt.step()
      expect(maxErr(p.data, expected).abs, `${name} step ${i + 1}`).toBeLessThan(1e-6)
    })
  }
  it("SGD", () => run("sgd", (p, opt) => new SGD([p], { lr: opt.lr })))
  it("SGD with momentum and weight decay", () =>
    run("sgdMomentum", (p, opt) => new SGD([p], { lr: opt.lr, momentum: opt.momentum, weightDecay: opt.weight_decay })))
  it("AdamW", () =>
    run("adamw", (p, opt) => new AdamW([p], { lr: opt.lr, beta1: opt.beta1, beta2: opt.beta2, eps: opt.eps, weightDecay: opt.weight_decay })))
  it("AdamW, other betas and eps, no decay", () =>
    run("adamwNoDecay", (p, opt) => new AdamW([p], { lr: opt.lr, beta1: opt.beta1, beta2: opt.beta2, eps: opt.eps, weightDecay: opt.weight_decay })))
})
