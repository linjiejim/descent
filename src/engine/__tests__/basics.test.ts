/** Seeded randomness, sampling filters, tokenizer, and the worker protocol (run in-process). */
import { describe, expect, it } from "vitest"
import { getBatch, syntheticCorpus } from "../data.ts"
import { rng } from "../rng.ts"
import { nextTokenDistribution } from "../sampling.ts"
import { CharTokenizer } from "../tokenizer.ts"
import { createTrainerHost } from "../worker/host.ts"
import type { TrainerEvent } from "../worker/protocol.ts"

describe("rng", () => {
  it("same seed, same stream; different seeds differ", () => {
    const a = rng(1)
    const b = rng(1)
    const c = rng(2)
    const sa = Array.from({ length: 5 }, () => a.next())
    expect(sa).toEqual(Array.from({ length: 5 }, () => b.next()))
    expect(sa).not.toEqual(Array.from({ length: 5 }, () => c.next()))
  })

  it("uniform and normal have the right moments", () => {
    const r = rng(3)
    const n = 20000
    let su = 0
    let sn = 0
    let sn2 = 0
    for (let i = 0; i < n; i++) {
      const u = r.next()
      expect(u >= 0 && u < 1).toBe(true)
      su += u
      const z = r.normal(2, 3)
      sn += z
      sn2 += z * z
    }
    expect(su / n).toBeCloseTo(0.5, 1)
    expect(sn / n).toBeCloseTo(2, 1)
    expect(Math.sqrt(sn2 / n - (sn / n) ** 2)).toBeCloseTo(3, 1)
  })

  it("shuffle is a permutation, sample gives distinct indices, categorical follows the weights", () => {
    const r = rng(4)
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5])
    const s = r.sample(10, 4)
    expect(new Set(s).size).toBe(4)
    const counts = [0, 0, 0]
    for (let i = 0; i < 30000; i++) counts[r.categorical([1, 0, 3])]++
    expect(counts[1]).toBe(0)
    expect(counts[2] / counts[0]).toBeCloseTo(3, 0)
  })
})

describe("sampling", () => {
  const logits = [2, 1, 0, -1, 3]
  it("temperature 1 is the softmax; temperature 0 is the argmax", () => {
    const p = nextTokenDistribution(logits)
    const z = logits.reduce((a, l) => a + Math.exp(l), 0)
    logits.forEach((l, i) => expect(p[i]).toBeCloseTo(Math.exp(l) / z, 6))
    expect(Array.from(nextTokenDistribution(logits, { temperature: 0 }))).toEqual([0, 0, 0, 0, 1])
  })

  it("lower temperature sharpens, higher flattens", () => {
    const top = (t: number) => nextTokenDistribution(logits, { temperature: t })[4]
    expect(top(0.5)).toBeGreaterThan(top(1))
    expect(top(2)).toBeLessThan(top(1))
  })

  it("top-k keeps the k largest", () => {
    const p = nextTokenDistribution(logits, { topK: 2 })
    expect(Array.from(p).map((x) => x > 0)).toEqual([true, false, false, false, true])
    expect(p[4] + p[0]).toBeCloseTo(1, 6)
  })

  it("top-p keeps the smallest set reaching p, and always at least one token", () => {
    const p = nextTokenDistribution(logits, { topP: 0.8 })
    // softmax: 3 → 0.636, 2 → 0.234 (cum 0.870 ≥ 0.8), so two tokens survive
    expect(Array.from(p).filter((x) => x > 0)).toHaveLength(2)
    const one = nextTokenDistribution(logits, { topP: 0.01 })
    expect(Array.from(one)).toEqual([0, 0, 0, 0, 1])
  })
})

describe("tokenizer and batches", () => {
  it("round-trips Chinese text one character per token", () => {
    const text = "床前明月光，疑是地上霜。\n举头望明月"
    const tok = CharTokenizer.fromText(text)
    const ids = tok.encode(text)
    expect(ids).toHaveLength(Array.from(text).length)
    expect(tok.decode(ids)).toBe(text)
    expect(tok.vocabSize).toBe(new Set(Array.from(text)).size)
    expect(() => tok.encode("雪")).toThrow()
    expect(tok.encode("雪月", true)).toEqual(tok.encode("月"))
  })

  it("targets are the inputs shifted by one", () => {
    const data = Int32Array.from({ length: 50 }, (_, i) => i)
    const { x, y } = getBatch(data, 3, 5, rng(1))
    for (let i = 0; i < 15; i++) expect(y[i]).toBe(x[i] + 1)
  })
})

describe("trainer host (the worker's logic, in-process)", () => {
  const setup = {
    text: syntheticCorpus(rng(2), 3000),
    seed: 5,
    model: { blockSize: 8, nLayer: 1, nHead: 2, nEmbd: 8 },
    train: { batchSize: 4 },
  }

  function collect() {
    const events: TrainerEvent[] = []
    let notify: () => void = () => {}
    const host = createTrainerHost((e) => {
      events.push(e)
      notify()
    }, 5)
    const until = (pred: (e: TrainerEvent) => boolean) =>
      new Promise<TrainerEvent>((resolve) => {
        const found = events.find(pred)
        if (found) return resolve(found)
        notify = () => {
          const f = events.find(pred)
          if (f) resolve(f)
        }
      })
    return { host, events, until }
  }

  it("init → ready; step n → exactly n steps reported, then paused", async () => {
    const { host, events, until } = collect()
    host.handle({ type: "init", setup, run: { reportEvery: 2, sampleEvery: 0 } })
    const ready = (await until((e) => e.type === "ready")) as Extract<TrainerEvent, { type: "ready" }>
    expect(ready.paramCount).toBeGreaterThan(0)
    expect(ready.initialLoss).toBeGreaterThan(2)
    host.handle({ type: "step", n: 5 })
    await until((e) => e.type === "status" && e.status === "paused")
    const losses = events.flatMap((e) => (e.type === "progress" ? e.losses : []))
    expect(losses).toHaveLength(5)
  })

  it("start/pause/resume runs, maxSteps ends in done, and the curve equals a reset run's", async () => {
    const { host, events, until } = collect()
    host.handle({ type: "init", setup, run: { reportEvery: 3, sampleEvery: 4, sampleLength: 10, maxSteps: 12 } })
    host.handle({ type: "start" })
    await until((e) => e.type === "status" && e.status === "running")
    host.handle({ type: "pause" })
    host.handle({ type: "resume" })
    await until((e) => e.type === "status" && e.status === "done")
    const first = events.flatMap((e) => (e.type === "progress" ? e.losses : []))
    expect(first).toHaveLength(12)
    expect(events.filter((e) => e.type === "sample").length).toBe(3)

    events.length = 0
    host.handle({ type: "reset" })
    host.handle({ type: "start" })
    await until((e) => e.type === "status" && e.status === "done")
    expect(events.flatMap((e) => (e.type === "progress" ? e.losses : []))).toEqual(first)
  })

  it("export → load restores the same weights (same samples at temperature 0)", async () => {
    const { host, until, events } = collect()
    host.handle({ type: "init", setup, run: { reportEvery: 5, sampleEvery: 0 } })
    host.handle({ type: "step", n: 10 })
    await until((e) => e.type === "status" && e.status === "paused")
    host.handle({ type: "sample", id: 1, prompt: "the ", maxNewTokens: 20, sampling: { temperature: 0 } })
    const before = (await until((e) => e.type === "sample" && e.id === 1)) as Extract<TrainerEvent, { type: "sample" }>
    host.handle({ type: "export" })
    const w = (await until((e) => e.type === "weights")) as Extract<TrainerEvent, { type: "weights" }>
    expect(w.step).toBe(10)
    host.handle({ type: "reset" })
    host.handle({ type: "load", weights: w.buffer })
    host.handle({ type: "sample", id: 2, prompt: "the ", maxNewTokens: 20, sampling: { temperature: 0 } })
    const after = (await until((e) => e.type === "sample" && e.id === 2)) as Extract<TrainerEvent, { type: "sample" }>
    expect(after.text).toBe(before.text)
    expect(after.step).toBe(10)
    expect(events.some((e) => e.type === "error")).toBe(false)
  })

  it("reports errors instead of throwing", () => {
    const { host, events } = collect()
    host.handle({ type: "start" })
    expect(events[0]).toEqual({ type: "error", message: "send init first" })
  })
})
