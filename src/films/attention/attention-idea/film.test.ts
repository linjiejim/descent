/**
 * attention/attention-idea's film: its numbers are the ones the lesson's second experiment computes (霜 asking in
 * the original order), and what the narration says is true of them.
 */
import fs from "node:fs"
import { describe, expect, it } from "vitest"
import script from "./film.json"
import * as N from "./numbers"
import { attendSentence, mix } from "@/widgets/attention/attention-idea"
import { ORIGINAL, sentenceVectors } from "@/widgets/attention/AttentionIdeaSwapLab"
import { trainedTable } from "@/widgets/representations/charvec"

const doc = JSON.parse(fs.readFileSync("public/data/representations/char-vectors.json", "utf8"))
const vectors = sentenceVectors(trainedTable(doc))
const run = attendSentence(vectors, ORIGINAL, N.ASKER, false)
const caption = (id: string) => {
  const l = script.lines.find((x) => x.id === id) as { text: string; caption?: string }
  return l.caption ?? l.text
}

describe("the film's numbers", () => {
  it("are the lesson's vectors: dot products, first numbers, weights, output", () => {
    expect(vectors[0]).toHaveLength(64)
    N.DOTS.forEach((d, j) => expect(d).toBeCloseTo(vectors[j].reduce((s, v, i) => s + v * vectors[N.ASKER][i], 0), 5))
    N.HEADS.forEach((h, j) => h.forEach((v, k) => expect(v).toBeCloseTo(vectors[j][k], 4)))
    N.WEIGHTS.forEach((w, j) => expect(w).toBeCloseTo(run.weights[j], 5))
    N.OUT.forEach((v, k) => expect(v).toBeCloseTo(run.out[k], 3))
    for (const v of vectors) expect(Math.hypot(...v)).toBeCloseTo(1, 10)
  })

  it("say what the captions say: 霜 4, 光 1.9, 68%, 9%, 5%, the rest smaller", () => {
    expect(N.SCORES[N.ASKER]).toBeCloseTo(4, 5)
    expect(N.f2(N.SCORES[N.GUANG])).toBe("1.92")
    expect(caption("top")).toContain("1.9")
    const others = N.WEIGHTS.filter((_, j) => j !== N.ASKER)
    expect(Math.max(...others)).toBe(N.WEIGHTS[N.GUANG])
    expect([N.pct(N.WEIGHTS[N.ASKER]), N.pct(N.WEIGHTS[N.GUANG]), N.pct(N.WEIGHTS[5])]).toEqual(["68%", "9%", "5%"])
    for (const s of ["68%", "9%", "5%"]) expect(caption("share")).toContain(s)
    N.WEIGHTS.forEach((w, j) => {
      if (j !== N.ASKER && j !== N.GUANG && j !== 5) expect(w).toBeLessThan(N.WEIGHTS[5])
    })
    expect(N.WEIGHTS.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
    expect(N.f2(N.EXP_SUM)).toBe(N.EXP_SUM.toFixed(2))
  })
})

describe("every cell the picture prints", () => {
  const f3 = (v: number) => v.toFixed(3)
  it("is the string the data itself rounds to", () => {
    for (let j = 0; j < vectors.length; j++) {
      expect(N.f2(N.DOTS[j])).toBe(N.f2(run.scores[j] / 4))
      expect(N.f2(N.SCORES[j])).toBe(N.f2(run.scores[j]))
      expect(N.EXPS[j].toFixed(j === N.ASKER ? 1 : 2)).toBe(Math.exp(run.scores[j]).toFixed(j === N.ASKER ? 1 : 2))
      expect(N.pct(N.WEIGHTS[j])).toBe(N.pct(run.weights[j]))
      expect(N.f2(N.WEIGHTS[j])).toBe(N.f2(run.weights[j]))
      for (let k = 0; k < N.SHOWN; k++) expect(N.f2(N.HEADS[j][k])).toBe(N.f2(vectors[j][k]))
    }
    for (let k = 0; k < N.SHOWN; k++) {
      expect(N.f2(N.OUT[k])).toBe(N.f2(run.out[k]))
      expect(N.f2(mix(vectors.map(() => 0.1), N.HEADS)[k])).toBe(N.f2(mix(vectors.map(() => 0.1), vectors)[k]))
      expect(f3(N.HEADS[N.ASKER][k])).toBe(f3(vectors[N.ASKER][k]))
      expect(f3(N.HEADS[N.GUANG][k])).toBe(f3(vectors[N.GUANG][k]))
      expect(f3(N.HEADS[N.ASKER][k] * N.HEADS[N.GUANG][k])).toBe(f3(vectors[N.ASKER][k] * vectors[N.GUANG][k]))
    }
    expect(N.EXP_SUM.toFixed(1)).toBe(run.scores.reduce((a, s) => a + Math.exp(s), 0).toFixed(1))
    expect(N.f2(N.HEADS[6][1])).toBe("0.02")
  })
})
