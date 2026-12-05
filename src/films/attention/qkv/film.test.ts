/**
 * attention/qkv's film: the numbers it puts on screen are the lesson's model and statistics, and what the narration
 * says about them is true of that model. Recomputed here from the weights, not read back from the film.
 */
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { runModel } from "@/widgets/attention/qkv-task"
import { SEED_SPREAD, STATS, THREE, TIED_KV, TRAINING, WIDE_STATS, WIDE_TRAINING } from "@/widgets/attention/qkv-weights"
import { matVec } from "@/engine/attention-head"
import { SETTINGS, train } from "../../../../scripts/data/attention/qkv-train"
import script from "./film.json"
import * as N from "./numbers"
import { film } from "./Film"
import timing from "./timing.json"

afterEach(cleanup)

const ROW = {
  entries: [
    { name: 0, digit: 3 },
    { name: 1, digit: 7 },
    { name: 2, digit: 1 },
    { name: 3, digit: 5 },
  ],
  ask: 1,
}
const run = runModel(THREE, ROW)
const dist = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]))
const narration = (id: string) => script.lines.find((l) => l.id === id)!.text

describe("the row the film runs: 甲3 乙7 丙1 丁5 问乙", () => {
  it("is the lesson's first row, and the model answers 7", () => {
    expect(N.TOKENS).toEqual(["甲3", "乙7", "丙1", "丁5", "问乙"])
    expect(N.EX).toEqual(ROW)
    expect(run.pred).toBe(7)
    expect(N.RUN.pred).toBe(7)
  })

  it("puts almost all the weight on 乙 (「权重几乎都在乙上」)", () => {
    expect(N.TARGET).toBe(1)
    expect(run.head.weights[1]).toBeGreaterThan(0.9)
    expect(run.head.weights[1]).toBeCloseTo(0.9914, 4)
    expect(N.HEAD.weights).toEqual(run.head.weights)
    expect(run.head.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
  })

  it("shows the query, keys, values, dot products, scores and output of that one forward pass", () => {
    expect(N.HEAD.q).toEqual(run.head.q)
    expect(N.HEAD.k).toEqual(run.head.k)
    expect(N.HEAD.v).toEqual(run.head.v)
    expect(N.HEAD.dots).toEqual(run.head.dots)
    expect(N.HEAD.scores.map((s) => s * Math.sqrt(TRAINING.dk))).toEqual(run.head.dots.map((d) => expect.closeTo(d, 12)))
    expect(N.HEAD.out).toEqual(run.head.out)
    expect(N.X_ASK).toEqual(run.xs[4])
    // the slow dot product: three products that add up to 乙's dot product
    expect(N.PRODUCTS.reduce((a, b) => a + b, 0)).toBeCloseTo(run.head.dots[1], 10)
    // 「取回来的向量里就带着乙的数字」: the output is within a few hundredths of 乙's value
    expect(dist(run.head.out, run.head.v[1])).toBeLessThan(0.15)
  })
})

describe("chapter 2: the matrices before training", () => {
  it("are the training script's own initial draws", () => {
    const start = train({ ...SETTINGS, steps: 0 }).weights
    expect(N.INIT.Wq).toEqual(start.Wq)
    expect(N.INIT.Wk).toEqual(start.Wk)
    expect(N.INIT.Wv).toEqual(start.Wv)
    expect(N.TRAINED.Wq).toEqual(THREE.Wq)
  })
})

describe("chapter 4: keys carry the name, values the digit", () => {
  it("乙7 → 乙4 barely moves the key and moves the value a lot (「键几乎不动，值变了很多」)", () => {
    const edited = runModel(THREE, { ...ROW, entries: ROW.entries.map((e, i) => (i === 1 ? { ...e, digit: 4 } : e)) })
    const key = dist(run.head.k[1], edited.head.k[1])
    const value = dist(run.head.v[1], edited.head.v[1])
    expect(N.KEY_MOVE).toBeCloseTo(key, 12)
    expect(N.VALUE_MOVE).toBeCloseTo(value, 12)
    expect(key).toBeCloseTo(0.36, 2)
    expect(value).toBeCloseTo(10.36, 2)
    // small against the key's own length (about 5), large against the value's (about 9.6)
    expect(key / Math.hypot(...run.head.k[1])).toBeLessThan(0.1)
    expect(value / Math.hypot(...run.head.v[1])).toBeGreaterThan(1)
    expect(edited.pred).toBe(4)
  })

  it("shows the tied model's own key for 乙7", () => {
    const x = TIED_KV.names[1].map((v, i) => v + TIED_KV.seconds[7][i])
    expect(N.TIED_KEY).toEqual(matVec(TIED_KV.Wk, x))
    expect(TIED_KV.Wk).toEqual(TIED_KV.Wv)
  })

  it("quotes the lesson's statistics (「五到七成」, 「也能学会」)", () => {
    expect(N.STAT.tiedAccuracy).toBe(STATS.tiedKv.unseen.accuracy)
    expect(N.STAT.tiedAccuracy).toBe(0.548)
    expect(N.STAT.tiedOtherSeeds).toEqual(SEED_SPREAD.tiedKv)
    expect(N.STAT.otherSeedCount).toBe(5)
    // 五到七成: every seed, the lesson's and the five others
    for (const a of [STATS.tiedKv.unseen.accuracy, SEED_SPREAD.tiedKv.min, SEED_SPREAD.tiedKv.max]) {
      expect(a).toBeGreaterThanOrEqual(0.5)
      expect(a).toBeLessThan(0.75)
    }
    expect(N.STAT.threeAccuracy).toBe(STATS.three.unseen.accuracy)
    expect(N.STAT.wideTiedAccuracy).toBe(WIDE_STATS.tiedKv.unseen.accuracy)
    expect(N.STAT.wideTiedAccuracy).toBe(1)
    expect([N.STAT.wideDModel, N.STAT.wideDk]).toEqual([WIDE_TRAINING.dModel, WIDE_TRAINING.dk])
    expect(WIDE_TRAINING.dk).toBeGreaterThan(TRAINING.dk)
    expect(narration("tied")).toContain("五到七成")
  })
})

describe("chapter 3: the 98%", () => {
  it("is the mean weight on the asked entry over the 1000 unseen rows", () => {
    expect(N.STAT.weightOnTarget).toBe(STATS.three.unseen.weightOnTarget)
    expect(N.STAT.tests).toBe(1000)
    expect(N.pct(N.STAT.weightOnTarget)).toBe("98%")
    expect(narration("weight")).toContain("百分之九十八")
  })
})

describe("chapter 5: dot products of random vectors", () => {
  it("have variance close to d_k, and softmax piles onto one key only when unscaled and wide", () => {
    for (const d of N.dimSamples()) {
      expect(d.variance / d.dk).toBeGreaterThan(0.85)
      expect(d.variance / d.dk).toBeLessThan(1.15)
      expect(d.raw.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
    }
    const wide = N.dimSamples()[2]
    expect(Math.max(...wide.raw)).toBeGreaterThan(0.9)
    expect(Math.max(...wide.scaled)).toBeLessThan(Math.max(...wide.raw))
  })
})

describe("chapter 4 on screen: the card and the vectors beside it", () => {
  it("are always the same entry (乙7 or 乙4), frame by frame", () => {
    const b = timing.beats
    const edited = { ...ROW, entries: ROW.entries.map((e, i) => (i === 1 ? { ...e, digit: 4 } : e)) }
    const of = { 7: runModel(THREE, ROW).head, 4: runModel(THREE, edited).head }
    const shown = (texts: string[], v: number[]) => v.every((x) => texts.includes(N.fmt(x)))
    let checked = 0
    for (let t = b.why3 + 0.6; t < b.scale - 0.5; t += 0.1) {
      const { container } = render(createElement(film.Stage, { t, b, still: false }))
      const texts = [...container.querySelectorAll("[data-film-text]")].map((e) => (e.textContent ?? "").trim())
      const cards = texts.filter((x) => /^乙\d$/.test(x))
      expect(cards.length, `t = ${t.toFixed(1)}: one card`).toBe(1)
      const d = Number(cards[0][1]) as 7 | 4
      const other = d === 7 ? 4 : 7
      expect(shown(texts, of[other].k[1]), `t = ${t.toFixed(1)}: card 乙${d}, key of 乙${other} beside it`).toBe(false)
      expect(shown(texts, of[other].v[1]), `t = ${t.toFixed(1)}: card 乙${d}, value of 乙${other} beside it`).toBe(false)
      if (t > b.why3 + 1 && t < b.both - 0.2) {
        expect(shown(texts, of[d].k[1]), `t = ${t.toFixed(1)}: 乙${d}'s key`).toBe(true)
        expect(shown(texts, of[d].v[1]), `t = ${t.toFixed(1)}: 乙${d}'s value`).toBe(true)
        checked++
      }
      cleanup()
    }
    expect(checked).toBeGreaterThan(100)
  }, 60_000)
})
