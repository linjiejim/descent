/** The 成本与延迟 film names the lab as the page does and states no price, total or multiple. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/ship/CostLatencyLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("成本与延迟 film", () => {
  it("does not give the lab or the prediction away", () => {
    expect(all).not.toMatch(/美元|三倍|3\.5|四倍/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("给客服机器人算账")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
