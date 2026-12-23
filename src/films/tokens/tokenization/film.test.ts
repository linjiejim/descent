/**
 * The numbers and names the 分词 film shows and says. Token ids, bytes and toy merges come from FILM_DATA, which
 * src/widgets/tokens/tokenization.test.tsx recomputes with the engine.
 */
import { describe, expect, it } from "vitest"
import { ANSWER_LABEL, LAB_TITLE, NEXT_LABEL } from "@/widgets/tokens/TokenizationGameLab"
import { CORPUS_FIELD, MERGE_FIELD, TYPE_TITLE } from "@/widgets/tokens/TokenizationTypeLab"
import { FILM_DATA, ROUNDS } from "@/widgets/tokens/tokenization-data"
import { film } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("分词 film: what it says is what it shows", () => {
  it("names the experiments and controls as the page does", () => {
    expect(text).toContain(LAB_TITLE)
    expect(text).toContain("合并次数")
    expect(text).toContain(ANSWER_LABEL)
    expect(text).toContain("换一换语料")
    expect(TYPE_TITLE).toContain("切成什么")
    expect(MERGE_FIELD).toBe("合并次数")
    expect(CORPUS_FIELD).toContain("语料")
    expect([ANSWER_LABEL, NEXT_LABEL]).toEqual(["直接看答案", "换一局"])
  })

  it("the toy merges and the joined token are the ones shown", () => {
    expect(FILM_DATA.line.map((t) => t.text).join("")).toBe("床前看月光，疑是地上霜。")
    expect(FILM_DATA.line.some((t) => t.text === "疑是")).toBe(true)
    expect(text).toContain("疑和是，合成了一个")
    expect(text).toContain("h 和 o 出现了三次")
    expect(FILM_DATA.toyA.cut[0]).toBe("hop")
  })

  it("cuts the sum on screen as the two groupings do", () => {
    const { l2r, r2l } = FILM_DATA.addition
    const sum = 8302080 + 3529456
    for (const [i, n] of [8302080, 3529456, sum].entries()) {
      expect(l2r[i]).toEqual(String(n).match(/\d{1,3}/g))
      expect(r2l[i]).toEqual(n.toLocaleString("en-US").split(","))
    }
  })

  it("gives away neither the game's corpora nor the prediction about strawberry under the poems tokenizer", () => {
    for (const r of ROUNDS) for (const line of r.lines) expect(text).not.toContain(line.trim())
    expect(text).not.toMatch(/10 个 token|十个 token|一个字母一个 token|不一定最少/)
  })

  it("the poster shows the joined token", () => {
    expect(film.poster).toBeGreaterThan(film.timing.beats.joined)
    expect(film.poster).toBeLessThan(film.timing.beats.words)
  })
})
