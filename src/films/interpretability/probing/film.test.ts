/** What the film of 探针 shows and names, against the experiments. */
import { describe, expect, it } from "vitest"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

describe("探针 film", () => {
  it("shows the model's numbers, and keeps the prediction off the soundtrack", () => {
    expect([FILM_NUMBERS.real, FILM_NUMBERS.byChar]).toEqual(["95%", "71%"])
    expect(FILM_NUMBERS.lens).toEqual([["风", "47.9%"], ["风", "3.2%"], ["吹", "6.2%"]])
    const all = script.lines.map((l) => l.text).join("")
    expect(all).not.toMatch(/几乎全对|位置向量|99/)
  })

  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
