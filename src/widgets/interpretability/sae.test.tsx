/** The numbers of interpretability/sae, recomputed from the shipped weights. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import data from "./sae-film.json"
import stored from "./sae-rounds.json"
import { splitPoems } from "./interp-activations"
import { ROUNDS, activation, filmExamples, makeRound, pageRounds, quiz, spots, type Sae } from "./sae-core"

const ROOT = path.resolve(__dirname, "../../..")
const read = (p: string) => fs.readFileSync(path.join(ROOT, p))
const corpus = JSON.parse(read("public/data/corpus/tang-wujue.json").toString()) as Corpus
const bin = read("public/data/start/tang-wujue-gpt.bin")
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)
const sae = JSON.parse(read("public/data/interpretability/sae/sae.json").toString()) as Sae

describe("interpretability/sae", () => {
  it("the numbers the text quotes", () => {
    expect([sae.features, sae.alive, sae.foundAgain]).toEqual([256, 202, 32])
    expect(sae.heldOut.unexplained).toBeCloseTo(0.138, 2)
    expect(sae.heldOut.active).toBeCloseTo(10.4, 1)
    expect(data.heldOut).toEqual(sae.heldOut)
    expect(data.inputs).toBe(sae.mean.length)
  })

  it("counts only features active at more than 20 training positions for seed matching", () => {
    const train = splitPoems(play).train
    const counts = Array.from({ length: sae.features }, (_, f) => spots(play, sae, f, train).filter((s) => s.a > 0).length)
    expect(counts.filter((n) => n > 0)).toHaveLength(247)
    expect(counts.filter((n) => n > 20)).toHaveLength(sae.alive)
    expect(Math.round(100 * sae.foundAgain / sae.alive)).toBe(16)
  }, 120_000)

  it("the page's encoder agrees with the training script on how many features are on", () => {
    let on = 0
    const held = splitPoems(play).held.slice(0, 40)
    for (let f = 0; f < sae.features; f++) on += spots(play, sae, f, held).filter((s) => s.a > 0).length
    expect(on / (40 * 25)).toBeGreaterThan(9)
    expect(on / (40 * 25)).toBeLessThan(12)
  }, 60_000)

  it("uses the same examples as the film", () => {
    expect(filmExamples(play, sae)).toEqual(data.examples)
  }, 60_000)

  it("the stored rounds of the lab are what the weights give", () => {
    expect(pageRounds(play, sae)).toEqual(stored)
    // rounding must not turn a lit item into an unlit one
    for (const r of stored) expect(r.items.filter((s) => s.a > 0)).toHaveLength(3)
  }, 60_000)

  it("every round has six examples and a half-and-half quiz", () => {
    expect(ROUNDS.map((r) => r.f)).toContain(1)
    for (const r of ROUNDS) {
      const { ex, items: q, periods } = makeRound(play, sae, r.f)
      if (r.f === 1) expect(periods).toEqual({ lit: 525, hits: 525, periods: 732, missed: 207 })
      const pool = spots(play, sae, r.f, splitPoems(play).train.slice(0, 600))
      const best = new Map<number, number>()
      for (const s of pool) best.set(s.poem, Math.max(best.get(s.poem) ?? 0, s.a))
      expect(new Set(ex.map((s) => s.poem)).size).toBe(6)
      expect(ex.map((s) => s.a)).toEqual([...best.values()].sort((a, b) => b - a).slice(0, 6))
      expect(ex.every((s) => s.a === best.get(s.poem))).toBe(true)
      expect(ex.length).toBe(6)
      expect(ex.every((s) => Number.isFinite(s.a) && s.a > 0)).toBe(true)
      expect(quiz(play, sae, r.f)).toEqual(q)
      expect(q.every((s) => s.a === 0 || s.a >= ex[0].a / 5)).toBe(true)
      expect(q.filter((s) => s.a > 0).length).toBe(3)
      expect(q.length).toBe(6)
    }
    expect(activation(sae, 0, new Float32Array(64))).toBeGreaterThanOrEqual(0)
  }, 60_000)
})
