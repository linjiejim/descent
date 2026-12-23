/**
 * attention/attention-idea's film: its numbers are the ones the lesson's second experiment computes (霜 asking in
 * the original order), and what the narration says is true of them.
 */
import fs from "node:fs"
import { describe, expect, it } from "vitest"
import script from "./film.json"
import * as N from "./numbers"
import { attendSentence } from "@/widgets/attention/attention-idea"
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
