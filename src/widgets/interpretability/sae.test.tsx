/** The numbers of interpretability/sae, recomputed from the shipped weights. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import { splitPoems } from "./interp-activations"
import { ROUNDS, activation, examples, quiz, spots, type Sae } from "./sae-core"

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
  })

  it("the page's encoder agrees with the training script on how many features are on", () => {
    let on = 0
    const held = splitPoems(play).held.slice(0, 40)
    for (let f = 0; f < sae.features; f++) on += spots(play, sae, f, held).filter((s) => s.a > 0).length
    expect(on / (40 * 25)).toBeGreaterThan(9)
    expect(on / (40 * 25)).toBeLessThan(12)
  }, 60_000)

  it("every round has six examples and a half-and-half quiz", () => {
    for (const r of ROUNDS) {
      const ex = examples(play, sae, r.f)
      expect(ex.length).toBe(6)
      expect(ex.every((s) => Number.isFinite(s.a) && s.a > 0)).toBe(true)
      const q = quiz(play, sae, r.f)
      expect(q.filter((s) => s.a > 0).length).toBe(3)
      expect(q.length).toBe(6)
    }
    expect(activation(sae, 0, new Float32Array(64))).toBeGreaterThanOrEqual(0)
  }, 60_000)
})
