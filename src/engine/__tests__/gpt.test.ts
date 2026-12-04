/** The whole GPT: gradients, traces, generation, save/load, determinism, and that it actually learns. */
import { describe, expect, it } from "vitest"
import { syntheticCorpus } from "../data.ts"
import { countParams, GPT, type GPTConfig } from "../gpt.ts"
import { rng } from "../rng.ts"
import { loadWeights, saveWeights } from "../serialize.ts"
import { noGrad } from "../tensor.ts"
import { GPTTrainer } from "../train.ts"
import { CharTokenizer } from "../tokenizer.ts"
import { gradCheck } from "./gradcheck.ts"

const tiny: GPTConfig = { vocabSize: 11, blockSize: 6, nLayer: 2, nHead: 2, nEmbd: 8 }

/** A model whose biases and LayerNorm parameters are not 0 and 1, so a missing term can't hide. */
function jittered(config: GPTConfig, seed: number): GPT {
  const r = rng(seed)
  const m = new GPT(config, r)
  for (const t of m.parameters()) {
    if (t.shape.length === 1) for (let i = 0; i < t.size; i++) t.data[i] += r.normal(0, 0.3)
    else for (let i = 0; i < t.size; i++) t.data[i] *= 10 // 0.02 → 0.2, so attention isn't uniform
  }
  return m
}

describe("GPT", () => {
  it("counts parameters the same way it builds them", () => {
    for (const c of [tiny, { vocabSize: 65, blockSize: 64, nLayer: 4, nHead: 4, nEmbd: 64 }]) {
      expect(new GPT(c, rng(1)).numParams()).toBe(countParams(c))
    }
  })

  it("gradients of every parameter match finite differences (through the logits)", () => {
    const m = jittered(tiny, 1)
    const r = rng(2)
    const B = 2
    const T = 5
    const idx = Array.from({ length: B * T }, () => r.int(tiny.vocabSize))
    const res = gradCheck(() => m.forward(idx, B, T).logits, m.parameters(), r, { eps: 1e-3, maxPerInput: 12 })
    expect(res.relErr, `relErr ${res.relErr}, maxAbsErr ${res.maxAbsErr}, ${res.checked} entries`).toBeLessThan(1e-3)
  })

  it("gradients of the loss match finite differences", () => {
    const m = jittered(tiny, 3)
    const r = rng(4)
    const B = 2
    const T = 6
    const idx = Array.from({ length: B * T }, () => r.int(tiny.vocabSize))
    const tgt = Array.from({ length: B * T }, () => r.int(tiny.vocabSize))
    const res = gradCheck(() => m.forward(idx, B, T, { targets: tgt }).loss!, m.parameters(), r, { eps: 1e-2, maxPerInput: 12 })
    expect(res.relErr, `relErr ${res.relErr}, maxAbsErr ${res.maxAbsErr}`).toBeLessThan(1e-3)
  })

  it("is causal: changing a later token never changes earlier logits", () => {
    const m = jittered(tiny, 5)
    const a = [1, 2, 3, 4, 5, 6]
    const b = [1, 2, 3, 9, 9, 9]
    const la = noGrad(() => m.forward(a, 1, 6).logits.data)
    const lb = noGrad(() => m.forward(b, 1, 6).logits.data)
    const V = tiny.vocabSize
    expect(Array.from(la.subarray(0, 3 * V))).toEqual(Array.from(lb.subarray(0, 3 * V)))
    expect(Array.from(la.subarray(3 * V))).not.toEqual(Array.from(lb.subarray(3 * V)))
  })

  it("trace exposes q/k/v, scores, weights and the residual stream consistently", () => {
    const m = jittered(tiny, 6)
    const ids = [3, 1, 4, 1, 5, 9]
    const { trace, logits } = noGrad(() => m.forward(ids, 1, 6, { trace: true }))
    expect(trace).not.toBeNull()
    const tr = trace!
    const C = tiny.nEmbd
    const hs = tr.headSize
    expect(tr.layers).toHaveLength(2)
    const L0 = tr.layers[0]
    // residual stream: in + attnOut = mid, mid + mlpOut = out, next layer starts where this one ended
    for (let i = 0; i < 6 * C; i++) {
      expect(L0.residIn[i]).toBeCloseTo(tr.tokEmb[i] + tr.posEmb[i], 6)
      expect(L0.residMid[i]).toBeCloseTo(L0.residIn[i] + L0.attnOut[i], 5)
      expect(L0.residOut[i]).toBeCloseTo(L0.residMid[i] + L0.mlpOut[i], 5)
    }
    expect(tr.layers[1].residIn).toBe(L0.residOut)
    // score[h][t][s] = q_t · k_s / √hs, weights = softmax over s ≤ t
    for (let h = 0; h < tr.nHead; h++) {
      for (let t = 0; t < 6; t++) {
        const row = (h * 6 + t) * 6
        let max = -Infinity
        for (let s = 0; s <= t; s++) {
          let dot = 0
          for (let i = 0; i < hs; i++) dot += L0.q[t * C + h * hs + i] * L0.k[s * C + h * hs + i]
          expect(L0.scores[row + s]).toBeCloseTo(dot / Math.sqrt(hs), 5)
          max = Math.max(max, L0.scores[row + s])
        }
        for (let s = t + 1; s < 6; s++) expect(L0.scores[row + s]).toBe(-Infinity)
        let z = 0
        for (let s = 0; s <= t; s++) z += Math.exp(L0.scores[row + s] - max)
        for (let s = 0; s <= t; s++) expect(L0.att[row + s]).toBeCloseTo(Math.exp(L0.scores[row + s] - max) / z, 6)
      }
    }
    // the same forward without a trace gives the same logits
    const plain = noGrad(() => m.forward(ids, 1, 6).logits.data)
    expect(Array.from(plain)).toEqual(Array.from(logits.data))
  })

  it("lastOnly logits equal the last row of the full logits", () => {
    const m = jittered(tiny, 8)
    const ids = [1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1]
    const full = noGrad(() => m.forward(ids, 2, 6).logits.data)
    const last = noGrad(() => m.forward(ids, 2, 6, { lastOnly: true }).logits.data)
    const V = tiny.vocabSize
    expect(Array.from(last.subarray(0, V))).toEqual(Array.from(full.subarray(5 * V, 6 * V)))
    expect(Array.from(last.subarray(V))).toEqual(Array.from(full.subarray(11 * V, 12 * V)))
  })

  it("generates within the vocabulary, longer than its block size, the same way for the same seed", () => {
    const m = jittered(tiny, 9)
    const a = m.generate([1, 2], 20, rng(5), { temperature: 0.8, topK: 5, topP: 0.9 })
    const b = m.generate([1, 2], 20, rng(5), { temperature: 0.8, topK: 5, topP: 0.9 })
    expect(a).toHaveLength(20)
    expect(a).toEqual(b)
    expect(a.every((t) => t >= 0 && t < tiny.vocabSize)).toBe(true)
    const greedy = m.generate([1, 2], 5, rng(1), { temperature: 0 })
    expect(greedy).toEqual(m.generate([1, 2], 5, rng(999), { temperature: 0 }))
  })

  it("saves and loads weights bit for bit, with tokenizer and meta", () => {
    const m = jittered(tiny, 10)
    const tok = new CharTokenizer("abcdefghij\n".split(""))
    const buf = saveWeights(m, { tokenizer: tok, meta: { step: 42 } })
    const loaded = loadWeights(buf)
    expect(loaded.header.config).toEqual(tiny)
    expect(loaded.header.meta).toEqual({ step: 42 })
    expect(loaded.tokenizer!.chars).toEqual(tok.chars)
    for (const [name, t] of m.params) expect(Array.from(loaded.model.params.get(name)!.data)).toEqual(Array.from(t.data))
    expect(() => loadWeights(new ArrayBuffer(16))).toThrow(/not a Descent weights file/)
  })
})

describe("training", () => {
  const text = syntheticCorpus(rng(1), 6000)
  const setup = { text, seed: 1, model: { blockSize: 16, nLayer: 1, nHead: 2, nEmbd: 24 }, train: { batchSize: 8, lr: 1e-2 } }

  it("same seed, same loss curve; different seed, different curve", () => {
    const run = (seed: number) => {
      const t = new GPTTrainer({ ...setup, seed })
      return Array.from({ length: 5 }, () => t.trainStep())
    }
    expect(run(1)).toEqual(run(1))
    expect(run(1)).not.toEqual(run(2))
  })

  it("asking for samples does not change the loss curve", () => {
    const a = new GPTTrainer(setup)
    const b = new GPTTrainer(setup)
    const la: number[] = []
    const lb: number[] = []
    for (let i = 0; i < 6; i++) {
      la.push(a.trainStep())
      lb.push(b.trainStep())
      if (i % 2 === 0) b.sample("the", 10)
      b.evaluate(1)
    }
    expect(la).toEqual(lb)
  })

  it("learns: a tiny GPT gets the synthetic corpus loss from ~ln(V) to below 1.5 in 150 steps", () => {
    const t = new GPTTrainer(setup)
    const start = t.evaluate(2, "train")
    expect(start).toBeGreaterThan(Math.log(t.tokenizer.vocabSize) - 0.3)
    for (let i = 0; i < 150; i++) t.trainStep()
    const end = t.evaluate(4)
    expect(end).toBeLessThan(1.5)
  })
})
