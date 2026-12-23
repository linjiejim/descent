import { describe, expect, it } from "vitest"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of pretraining/in-context", () => {
  it("shows six keys, six colours, and three different codes", () => {
    expect([FILM_NUMBERS.keys, FILM_NUMBERS.values]).toEqual([6, 6])
    expect(new Set(FILM_NUMBERS.codes.map(String)).size).toBe(3)
    expect(text).toContain("六个字对六种颜色")
  })

  it("does not say how the model does on a key never shown: that is the reader's bet", () => {
    for (const phrase of ["排除", "没出现过"]) expect(text).not.toContain(phrase)
  })
})
