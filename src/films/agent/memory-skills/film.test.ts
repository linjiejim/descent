/** The 记忆与技能 film names the labs as the page does and gives away no recorded outcome. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/MemoryNotesLab"
import { SKILL_LAB_TITLE } from "@/widgets/agent/MemorySkillsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("记忆与技能 film", () => {
  it("does not give the lab or the prediction away", () => {
    expect(all).not.toMatch(/前台|出差|红茶|清河|发票/)
  })
  it("names the labs and has its poster inside", () => {
    expect([LAB_TITLE, SKILL_LAB_TITLE]).toEqual(["两周后，他又来了", "用到时才翻开的规矩"])
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
