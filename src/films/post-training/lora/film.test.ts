import { describe, expect, it } from "vitest"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/lora says the numbers the code gives", () => {
  it("counts", () => {
    expect([FILM_NUMBERS.full, FILM_NUMBERS.rank4]).toEqual([1024, 256])
    expect(text).toContain("一千零二十四")
    expect(text).toContain("二百五十六")
    expect([FILM_NUMBERS.total, FILM_NUMBERS.count1, FILM_NUMBERS.count8]).toEqual([36032, 1120, 8288])
    expect(text).toContain("三万六千零三十二个参数")
    expect(text).toContain("一千一百二十")
    expect(text).toContain("八千二百八十八")
    expect(FILM_NUMBERS.count8 / FILM_NUMBERS.total).toBeLessThan(0.25)
  })

  it("does not say how well a rank does: that is the reader's bet", () => {
    for (const phrase of ["几乎没学会", "一半", "追不上"]) expect(text).not.toContain(phrase)
  })
})
