/** The 工具设计 film shows the tool lists that were sent, and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/ToolDesignLab"
import { CLEAR, VAGUE, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("工具设计 film", () => {
  it("shows three tools of each list", () => {
    expect([VAGUE.length, CLEAR.length]).toEqual([3, 3])
  })
  it("does not give the prediction or the recorded picks away", () => {
    expect(all).not.toMatch(/变少|10222|7904/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("看着清单挑工具")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
