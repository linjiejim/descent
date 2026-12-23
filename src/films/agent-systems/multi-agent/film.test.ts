/** The 多 Agent film names the lab as the page does and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent-systems/MultiAgentLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("多 Agent film", () => {
  it("does not give the lab away", () => {
    expect(all).not.toMatch(/营地|包裹|上限|3317|10682/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("一个人查，还是分头查")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
