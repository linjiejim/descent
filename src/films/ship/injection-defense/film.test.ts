/** The 架构级防御 film names the lab as the page does and does not say which harms stay open. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/ship/InjectionDefenseLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("架构级防御 film", () => {
  it("does not give the prediction away", () => {
    expect(all).not.toMatch(/文字类|文字内容|挡不住/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("一封信，只许装一道防线")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
