/** The 提示 film draws an example of its own and gives away no score. */
import { describe, expect, it } from "vitest"
import { LAB_MESSAGES, MESSAGE, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("提示怎么起作用 film", () => {
  it("does not demonstrate on one of the lab's messages", () => {
    expect(LAB_MESSAGES).not.toContain(MESSAGE)
  })
  it("does not tell what the role switch does to the score", () => {
    expect(all).not.toMatch(/没有提高|零条|不管用/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
