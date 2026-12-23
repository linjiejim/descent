/** The speculative film shows a real round and names the labs as the page does. */
import { describe, expect, it } from "vitest"
import { CHECK_TITLE, RULE_LABEL } from "@/widgets/inference/SpeculativeCheckLab"
import { STEP_TITLE } from "@/widgets/inference/SpeculativeStepLab"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

describe("投机解码 film", () => {
  it("draws a round in which one guess is kept and the next refused", () => {
    expect(FILM_NUMBERS.kept.kept).toBe(true)
    expect(FILM_NUMBERS.kept.p).toBeGreaterThanOrEqual(FILM_NUMBERS.kept.q)
    expect(FILM_NUMBERS.refused.kept).toBe(false)
    expect(FILM_NUMBERS.refused.p).toBeLessThan(FILM_NUMBERS.refused.q)
    expect(FILM_NUMBERS.gpt).toBeGreaterThan(FILM_NUMBERS.table)
  })
  it("keeps the answer to the rule prediction off the soundtrack and names the labs", () => {
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/重抽|偏多/)
    expect([STEP_TITLE, CHECK_TITLE, RULE_LABEL.paper]).toEqual(["草稿猜，大模型核对", "抽很多次，分布变了没有", "原论文的规则"])
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
