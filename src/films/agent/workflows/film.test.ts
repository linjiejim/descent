/** The 工作流 film names the lab as the page does and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/WorkflowsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("工作流 film", () => {
  it("does not give the lab or the prediction away", () => {
    expect(all).not.toMatch(/放行|116|罐茶|盖碗/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("一条消息，五种编排")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
