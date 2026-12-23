/** The numbers of inference/sampling, recomputed from the shipped model, and the two experiments' rules. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import { OPENING, batchStats, distributionAfter, handBars, kept, lineDone, openingIds, segmentOf, topBars, writeBatch } from "./sampling-core"
import data from "./sampling-numbers.json"

const ROOT = path.resolve(__dirname, "../../..")
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)

describe("inference/sampling", () => {
  it("temperature keeps the order and moves the top probability the way the text says", () => {
    const at = (T: number) => topBars(play, distributionAfter(play, openingIds(play, OPENING), { temperature: T }), 6)
    for (const [T, want] of [[0.5, data.cold], [1, data.plain], [2, data.hot]] as const) {
      expect(at(T).map((b) => [b.ch, Math.round(b.p * 1e5) / 1e5])).toEqual(want)
    }
    expect(kept(distributionAfter(play, openingIds(play, "春风"), { topP: 0.8 }))).toBe(data.keptTopP.spring)
    expect(kept(distributionAfter(play, openingIds(play, "床前"), { topP: 0.8 }))).toBe(data.keptTopP.bed)
  })

  it("the batches of fifty give the counts the lesson quotes", () => {
    for (const [T, want] of [[0, data.greedy], [1, data.one], [2, data.two]] as const) {
      const s = batchStats(writeBatch(play, { temperature: T }))
      expect([s.distinct, s.shaped]).toEqual([want.distinct, want.shaped])
    }
  }, 120_000)

  it("both ends of every control stay finite", () => {
    for (const opts of [{ temperature: 0 }, { temperature: 2, topK: 100, topP: 0.05 }, { temperature: 0.1, topK: 1, topP: 1 }]) {
      const p = distributionAfter(play, openingIds(play, "春风"), opts)
      expect(p.every((x) => Number.isFinite(x))).toBe(true)
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4)
    }
  })

  it("the hand game's ruler: at most eight segments adding to one, the number picks exactly one", () => {
    const bars = handBars(play, openingIds(play, "春风"))
    expect(bars.length).toBeLessThanOrEqual(8)
    expect(bars.reduce((a, b) => a + b.p, 0)).toBeCloseTo(1, 4)
    expect(segmentOf(bars, 0)).toBe(0)
    expect(segmentOf(bars, 0.999999)).toBe(bars.length - 1)
    expect(lineDone("春风吹柳色，")).toBe(true)
    expect(lineDone("春风")).toBe(false)
  })
})
