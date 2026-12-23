/** The 先查再答 film demonstrates on a paragraph no recorded question asks about, and gives no result away. */
import { describe, expect, it } from "vitest"
import { RUNS } from "@/widgets/retrieval/rag-core"
import { DEMO, DEMO_QUESTION, LARGE, PIECES, SMALL, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("先查再答 film", () => {
  it("demonstrates a question of its own, whose paragraph is recalled", () => {
    expect(RUNS.cases.map((c) => c.task)).not.toContain(DEMO_QUESTION)
    expect(DEMO.length).toBe(4)
    expect(PIECES[DEMO[0].i].from).toContain("p13")
  })
  it("keeps the reservation rule intact and splits usage at sentence boundaries", () => {
    expect(SMALL).toHaveLength(2)
    expect(SMALL.every((piece) => piece.text.endsWith("。"))).toBe(true)
    expect(LARGE.from).toEqual(["p13", "p14"])
    expect(LARGE.text).toContain(SMALL.map((piece) => piece.text).join(""))
  })
  it("does not give the guess away", () => {
    expect(all).not.toMatch(/答对|五个|5 个/)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
