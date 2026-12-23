/** Rounding behaves as the lesson says, and the numbers it quotes are the model's. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import { ALL_BITS, encode, heldOut, levels, usedCodes, meanLoss, quantize, sizeBytes, writePoems, type Grouping } from "./quantization-core"
import { dealFor } from "./QuantizationBlindLab"
import data from "./quantization-numbers.json"

const ROOT = path.resolve(__dirname, "../../..")
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)

describe("inference/quantization", () => {
  it("reserves one code for symmetry and keeps all vector parameters at 32 bits", () => {
    for (const bits of [2, 4, 8]) expect(usedCodes(bits)).toBe(2 ** bits - 1)
    const vectors = [...play.model.params.values()].filter((t) => t.shape.length < 2)
    expect(vectors.reduce((sum, t) => sum + t.size, 0)).toBe(1792)
  })

  it("codes stay in range and read back within half a step, also for an all-zero group", () => {
    for (const bits of [2, 3, 4, 8]) {
      const w = [0.9, -0.31, 0.02, -1.2]
      const { q, scale } = encode(w, bits)
      q.forEach((k, i) => {
        expect(Math.abs(k)).toBeLessThanOrEqual(levels(bits))
        expect(Math.abs(w[i] - k * scale)).toBeLessThanOrEqual(scale / 2 + 1e-9)
      })
      expect(Array.from(encode([0, 0], bits).q)).toEqual([0, 0])
    }
  })

  it("the table is what the model gives", () => {
    const poems = heldOut(play)
    for (const r of data.table) {
      const m = quantize(play.model, r.bits as never, r.grouping as Grouping)
      expect(meanLoss(play, m, poems)).toBeCloseTo(r.loss, 3)
      expect(sizeBytes(m, r.bits as never, r.grouping as Grouping)).toBe(r.bytes)
    }
    const at = (g: string, b: number) => data.table.find((r) => r.grouping === g && r.bits === b)!.loss
    expect(Math.abs(at("tensor", 8) - at("tensor", 32))).toBeLessThan(0.01)
    expect(at("row", 4)).toBeLessThan(at("tensor", 4))
    expect(at("tensor", 2)).toBeGreaterThan(at("tensor", 3))
  }, 60_000)

  it("deals all five versions every round and writes poems without NaN", () => {
    for (let r = 0; r < 6; r++) expect([...dealFor(r)].sort()).toEqual([...ALL_BITS].sort())
    for (const p of writePoems(play, quantize(play.model, 2, "row"), "秋夜")) expect(p.startsWith("秋夜")).toBe(true)
  }, 30_000)
})
