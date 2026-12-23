/** The 常驻 Agent film names the lab as the page does and gives away no prediction. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent-systems/SuperAgentLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("常驻 Agent film", () => {
  it("does not give the prediction away", () => {
    expect(all).not.toMatch(/零件|一件都|接不住/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("开哪几个开关")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
