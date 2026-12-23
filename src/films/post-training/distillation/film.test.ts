import { describe, expect, it } from "vitest"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/distillation", () => {
  it("a higher temperature flattens the bars and keeps them a distribution", () => {
    const sum = (p: number[]) => p.reduce((a, b) => a + b, 0)
    expect(sum(FILM_NUMBERS.hot)).toBeCloseTo(1)
    expect(Math.max(...FILM_NUMBERS.hot)).toBeLessThan(Math.max(...FILM_NUMBERS.one))
  })

  it("does not say how the two students do: that is the reader's bet", () => {
    for (const phrase of ["低得多", "明显更低", "接近老师"]) expect(text).not.toContain(phrase)
  })
})
