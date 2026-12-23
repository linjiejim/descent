import { describe, expect, it } from "vitest"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

describe("Q 学习 film", () => {
  it("the corridor's values move one square back per episode", () => {
    const [a, b, c] = FILM_NUMBERS.after
    expect(a).toEqual([0, 0, 10])
    expect(b).toEqual([0, 9, 10])
    expect(c[0]).toBeCloseTo(8.1)
    const text = script.lines.map((l) => ("caption" in l ? l.caption : l.text)).join("")
    expect(text).toContain("10 分")
  })
})
