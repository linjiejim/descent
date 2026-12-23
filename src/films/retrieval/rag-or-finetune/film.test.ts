/** The film names the lab's four paths and shows none of its cards or figures. */
import { describe, expect, it } from "vitest"
import { CARDS } from "@/widgets/retrieval/rag-or-finetune-core"
import { FOUR, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("微调、RAG 还是长上下文 film", () => {
  it("names the four paths", () => {
    for (const p of FOUR) expect(all).toContain(p)
  })
  it("shows no card and no figure of the lab", () => {
    for (const c of CARDS) expect(all).not.toContain(c.title)
    expect(all).not.toMatch(/15 万|三千|四点五亿/)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
