/** The 长上下文退化 film gives away nothing of this lesson's recording. */
import { describe, expect, it } from "vitest"
import { QUESTIONS, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("长上下文退化 film", () => {
  it("names both questions", () => {
    expect(QUESTIONS).toEqual(["找一句话", "找五条再加减"])
  })
  it("does not say which level goes wrong", () => {
    expect(all).not.toMatch(/五十行|短记录就|一直不错/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
