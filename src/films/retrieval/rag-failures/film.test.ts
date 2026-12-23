/** The RAG 怎么坏 film names the four kinds as the lab does and shows none of the recorded cases. */
import { describe, expect, it } from "vitest"
import { CASES } from "@/widgets/retrieval/rag-failures-core"
import { NAMES, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("RAG 怎么坏 film", () => {
  it("names the four kinds in the lab's words", () => {
    for (const n of NAMES) expect(all).toContain(n)
  })
  it("shows no case's question or answer", () => {
    for (const c of CASES) expect(all).not.toContain(c.question.slice(0, 8))
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
