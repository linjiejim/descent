/** The 评 Agent film names the lab as the page does and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent-systems/AgentEvalsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("评 Agent film", () => {
  it("does not give the lab away", () => {
    expect(all).not.toMatch(/计算器|上限|十次里|一次对/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("看一次，还是看十次")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
