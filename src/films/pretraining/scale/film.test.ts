import { describe, expect, it } from "vitest"
import { BUDGETS, WIDTHS } from "@/widgets/pretraining/scale-core"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of pretraining/scale", () => {
  it("draws the lab's budgets and sizes", () => {
    expect(FILM_NUMBERS.budgets).toBe(BUDGETS.length)
    expect(FILM_NUMBERS.sizes.length).toBe(WIDTHS.length)
  })

  it("does not say how the loss moves when only the model grows: that is the reader's bet", () => {
    for (const phrase of ["先降后升", "又升", "反而"]) expect(text).not.toContain(phrase)
  })
})
