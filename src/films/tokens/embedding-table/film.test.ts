/**
 * The numbers and names the 向量表 film shows and says. They come from TABLE_DATA, which
 * src/widgets/tokens/embedding-table.test.tsx recomputes from the model.
 */
import { describe, expect, it } from "vitest"
import { TABLE_DATA as D } from "@/widgets/tokens/embedding-table-data"
import { LAB_TITLE as GUESS_TITLE } from "@/widgets/tokens/EmbeddingTableGuessLab"
import { LAB_TITLE as SHUFFLE_TITLE } from "@/widgets/tokens/EmbeddingTableShuffleLab"
import { film } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("向量表 film: what it says is what it shows", () => {
  it("says the model's numbers", () => {
    for (const n of [D.sentence[0].id, D.sentence[1].id, D.vocab, D.width, D.tableParams]) expect(text).toContain(String(n))
    expect(text).toContain(`${D.sharePct}%`)
    expect(D.sentence[0].ch).toBe("床")
    expect(D.film.before.map((n) => n.ch).join("、")).toBe("点、惨、胜")
    expect(D.film.after.map((n) => n.ch).join("、")).toBe("六、八、七")
    expect(text).toContain("点、惨、胜")
    expect(text).toContain("六、八、七")
  })

  it("names the experiments as the page does", () => {
    expect(text).toContain(GUESS_TITLE)
    expect(text).toContain(SHUFFLE_TITLE)
  })

  it("gives away neither prediction: the never-seen rows, and what renumbering changes", () => {
    expect(text).not.toContain(D.never.example)
    expect(text).not.toMatch(/没出现过|一个数都不变|打乱/)
  })

  it("the poster shows the looked-up row", () => {
    expect(film.poster).toBeGreaterThan(film.timing.beats.same)
    expect(film.poster).toBeLessThan(film.timing.beats.random)
  })
})
