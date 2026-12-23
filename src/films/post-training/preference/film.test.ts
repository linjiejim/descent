import { describe, expect, it } from "vitest"
import { follows } from "@/widgets/post-training/sft-core"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/preference", () => {
  it("shows two real obedient answers and the number of pairs the lab asks for", () => {
    expect(follows(FILM_NUMBERS.ch, FILM_NUMBERS.a) && follows(FILM_NUMBERS.ch, FILM_NUMBERS.b)).toBe(true)
    expect(FILM_NUMBERS.pairs).toBe(10)
    expect(text).toContain("十对回答")
  })

  it("does not tell what ten pairs do: that is the reader's bet", () => {
    for (const phrase of ["不稳定", "记住了", "时有时无"]) expect(text).not.toContain(phrase)
  })
})
