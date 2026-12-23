/** transformer/block's film: the numbers it says and draws are the model's. */
import { describe, expect, it } from "vitest"
import { BLOCK_NUMBERS as N } from "@/widgets/transformer/block-numbers"
import script from "./film.json"
import { std } from "@/widgets/transformer/block-model"

const caption = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return ("caption" in l && l.caption ? l.caption : l.text) as string
}

describe("一个 block film: the numbers are the model's", () => {
  it("the model has 2 blocks, 64 numbers a vector, a middle layer of 256", () => {
    expect([N.nLayer, N.width, N.hidden]).toEqual([2, 64, 256])
    expect(caption("stack")).toContain("2 个")
    expect(caption("vec")).toContain("64 个数")
    expect(caption("wide")).toContain("256")
  })

  it("the comma's lengths and standard deviation", () => {
    expect(caption("len")).toContain(N.xLen.toFixed(2))
    expect(caption("len")).toContain(N.attnLen.toFixed(2))
    expect(caption("sum")).toContain(N.midLen.toFixed(2))
    expect(caption("std")).toContain(N.xStd.toFixed(2))
  })

  it("the two largest head-averaged weights of the comma are on the newline and 月", () => {
    const chars = ["换行", ...Array.from(N.sentence)]
    const top = N.weights.map((w, i) => ({ w, c: chars[i] })).sort((a, b) => b.w - a.w)
    expect(top.slice(0, 2).map((x) => x.c)).toEqual(["换行", "月"])
    expect(N.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2)
  })

  it("the second half of the layer norm and what the MLP reads come from the same run", () => {
    expect(N.z.length).toBe(64)
    expect(std(N.z)).toBeCloseTo(1, 2)
    expect(N.normStd.toFixed(2)).toBe("0.82")
    expect(std(N.norm)).toBeCloseTo(N.normStd, 2)
    expect(N.mlpIn).toHaveLength(N.weights.length)
    expect(N.mlpIn[6][0]).toBeCloseTo(-0.253, 3)
    expect(N.residIn[6][0]).toBeCloseTo(-0.075, 3)
  })

  it("no ablation result is given away: the reader bets on it", () => {
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/涨得最多|最要紧|最重要/)
  })
})
