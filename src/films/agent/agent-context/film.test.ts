/** The 上下文 film names the lab as the page does and gives away no recorded outcome. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/AgentContextLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("上下文 film", () => {
  it("does not give the lab or the prediction away", () => {
    expect(all).not.toMatch(/气泡水|花生|过敏|甜心|两个/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("五条记录，只能留三条")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
