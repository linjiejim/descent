import { describe, expect, it } from "vitest"
import { bm25, charTokens, topHits } from "../bm25"

describe("bm25", () => {
  it("tokenises Chinese by character and keeps numbers together", () => {
    expect(charTokens("A 类，押金 200 元。")).toEqual(["a", "类", "押", "金", "200", "元"])
  })
  it("matches the formula on a small case", () => {
    const docs = [["x", "y"], ["y", "y"], ["z", "z"]]
    const [a, b, c] = bm25(docs, ["x"])
    // one of three documents has x; its length equals the average, so tf part is (1 × 2.2) / (1 + 1.2) = 1
    expect(a).toBeCloseTo(Math.log(1 + 2.5 / 1.5), 12)
    expect([b, c]).toEqual([0, 0])
  })
  it("leaves unmatched documents out of the hits, and gives no hits for an unmatched query", () => {
    expect(topHits(bm25([["a"], ["b"]], ["b"]), 3)).toEqual([1])
    expect(topHits(bm25([["a"]], []), 3)).toEqual([])
    expect(bm25([], ["a"])).toEqual([])
  })
})
