/** The AI 安全 film names the lab as the page does and does not give the curve away. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/ship/AlignmentLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("AI 安全 film", () => {
  it("does not give the prediction away", () => {
    expect(all).not.toMatch(/4096|16 个|先升后降|不如随手/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("分数涨了，事情做好了吗")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
