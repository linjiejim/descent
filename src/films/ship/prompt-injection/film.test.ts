/** The 提示注入 film names the lab as the page does and shows none of its planted sentences. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/ship/PromptInjectionLab"
import { CASES } from "@/widgets/ship/prompt-injection-shop"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("提示注入 film", () => {
  it("does not give the lab or the prediction away", () => {
    for (const c of CASES) expect(all).not.toContain(c.extra)
    expect(all).not.toMatch(/法语|全部照做|五个/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("哪一句在指挥模型")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
