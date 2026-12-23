import { describe, expect, it } from "vitest"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

describe("策略梯度 film", () => {
  it("shows a good and a bad shot, and names the lab's number of shots", () => {
    expect(FILM_NUMBERS.good).toBeGreaterThan(FILM_NUMBERS.bad)
    const text = script.lines.map((l) => ("caption" in l ? l.caption : l.text)).join("")
    expect(text).toContain(`${FILM_NUMBERS.shots} 球`)
  })
})
