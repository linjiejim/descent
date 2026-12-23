import { describe, expect, it } from "vitest"
import numbers from "@/widgets/post-training/sft-numbers.json"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/sft", () => {
  it("shows the template the lab trains with", () => {
    expect(FILM_NUMBERS.special).toBe(3)
    expect(text).toContain("三个特殊 token")
    expect(FILM_NUMBERS.length).toBe(FILM_NUMBERS.seq)
    expect(FILM_NUMBERS.example.length).toBe(12)
    expect(text).toContain("十个汉字和两个标点")
    expect(FILM_NUMBERS.goal).toBe(0.8)
    expect(text).toContain("达到八成")
    expect([...FILM_NUMBERS.sizes]).toEqual([16, 100, 913])
    expect(text).toContain("三种数据量")
  })

  it("gives away no result of a run: those are the reader's bet", () => {
    for (const phrase of ["背出来", "背下来", "原样搬", `${Math.round(numbers.bySize["100"].copied * 100)}%`]) expect(text).not.toContain(phrase)
  })
})
