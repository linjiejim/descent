/** The 向量检索 film demonstrates with a question of its own and gives away none of the lab's results. */
import { describe, expect, it } from "vitest"
import { PASSAGES, QUESTIONS } from "@/widgets/retrieval/vector-search-core"
import { DEMO, DEMO_KEYWORD, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("向量检索 film", () => {
  it("uses a question the lab does not ask, and keyword search finds its passage", () => {
    expect(QUESTIONS.map((q) => q.text)).not.toContain(DEMO)
    expect(PASSAGES[DEMO_KEYWORD.order[0]].title).toBe("春晓")
    expect(PASSAGES[DEMO_KEYWORD.order[0]].text).toContain("花落知多少")
  })
  it("does not give the prediction away", () => {
    expect(all).not.toContain("想家")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
