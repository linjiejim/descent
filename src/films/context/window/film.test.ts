/** The 上下文窗口 film shows measured block sizes and gives away no recorded reply. */
import { describe, expect, it } from "vitest"
import { runOf } from "@/widgets/context/window-core"
import { BLOCKS, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("上下文窗口 film", () => {
  it("draws the measured sizes", () => {
    expect(Math.abs(BLOCKS.reduce((s, x) => s + x.n, 0) - runOf("answer-full").input)).toBeLessThanOrEqual(2)
  })
  it("does not tell what the dropped request answered", () => {
    expect(all).not.toMatch(/花生|绿豆|桂花/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
