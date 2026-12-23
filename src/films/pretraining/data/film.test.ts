import { describe, expect, it } from "vitest"
import { DATA } from "@/widgets/pretraining/data-core"
import { FILM_NUMBERS, SQUARES } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of pretraining/data", () => {
  it("draws the pile it says it draws", () => {
    for (const [kind, n] of Object.entries(FILM_NUMBERS.squares)) expect(SQUARES.filter((k) => k === kind).length).toBe(n)
    expect(DATA.sample.exam).toContain(FILM_NUMBERS.exampleExam)
  })

  it("does not say which rule helps the loss most: that is the reader's bet", () => {
    for (const phrase of ["降得最多", "最有效", "最管用"]) expect(text).not.toContain(phrase)
  })
})
