/** The 审 AI 的产出 film names the lab as the page does and shows none of the report's items. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/ship/ReviewAiLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("审 AI 的产出 film", () => {
  it("does not give the lab or the predictions away", () => {
    expect(all).not.toMatch(/390|370|云岭|满 200|百分之十八|18%/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("审一份 AI 写的月报")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
