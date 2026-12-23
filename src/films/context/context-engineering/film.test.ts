/** The 上下文工程 film gives away no recorded verdict. */
import { describe, expect, it } from "vitest"
import { LABELS, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("上下文工程 film", () => {
  it("shows the five pieces of the lab", () => {
    expect(LABELS).toHaveLength(5)
  })
  it("does not say what the model answered", () => {
    expect(all).not.toMatch(/不能退|答错了/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
