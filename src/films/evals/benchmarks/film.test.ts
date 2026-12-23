/** evals/benchmarks's film shows one real exam question and none of the experiment's scores. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/evals/BenchmarksLab"
import { EXAM, FRESH } from "@/widgets/evals/benchmarks"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("基准怎么坏掉 film", () => {
  it("the fresh question is not on the exam", () => {
    expect(EXAM.some(([a, b]) => a === FRESH[0][0] && b === FRESH[0][1])).toBe(false)
    expect(script.lines.find((l) => l.id === "gsm")?.caption).toContain("1205 道")
    expect(FILM_NUMBERS.q).not.toBe(FILM_NUMBERS.fresh)
  })
  it("names the experiment as the page does and keeps the prediction's answer off", () => {
    expect(script.lines.find((l) => l.id === "todo1")!.text).toContain(LAB_TITLE)
    expect(all).not.toMatch(/几乎不变|查不出/)
  })
})
