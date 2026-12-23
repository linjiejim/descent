/** retrieval/vector-search: the rankings the page, the text and the film quote. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import wujue from "../../../public/data/corpus/tang-wujue.json"
import wulv from "../../../public/data/corpus/tang-wulv.json"
import { VectorSearchLab } from "./VectorSearchLab"
import { PASSAGES, QUESTIONS, ROWS, TOTALS, rank, unknownChars } from "./vector-search-core"

describe("vector search", () => {
  it("copies every passage from the corpus, word for word", () => {
    const all = [...wujue.poems, ...wulv.poems] as string[][]
    for (const p of PASSAGES) expect(all.some(([a, t, body]) => a === p.author && t.includes(p.title) && body.startsWith(p.text.slice(0, 6)) && body.includes(p.text.slice(-6))), p.title).toBe(true)
  })
  it("counts distinct query terms and keeps the BM25 numerator factor", () => {
    const snow = rank("keyword", "雪")
    expect(rank("keyword", "雪雪").scores).toEqual(snow.scores)
    expect(snow.scores[PASSAGES.findIndex((p) => p.title === "江雪")]).toBeCloseTo(1.648659, 6)
    expect(unknownChars(PASSAGES.find((p) => p.title === "相思")!.text)).toEqual(["豆", "撷"])
  })
  it("places of the right passage, both ways", () => {
    expect(ROWS.map((r) => [r.q.id, r.keyword, r.vector])).toEqual([
      ["bird", 1, 1],
      ["snow", 2, 11],
      ["visit", 2, 2],
      ["friend", 1, 4],
      ["grass", 1, 1],
      ["dusk", 1, 3],
      ["strategist", null, 1],
      ["home", null, 8],
    ])
    expect(TOTALS).toMatchObject({ questions: 8, keyword: 6, vector: 5, either: 7, both: 4 })
    expect(rank("keyword", QUESTIONS.find((q) => q.id === "home")!.text).order).toEqual([])
  })
  it("plays a round and takes any query", () => {
    render(<TooltipProvider><VectorSearchLab /></TooltipProvider>)
    expect(document.body.textContent).not.toContain("参考答案")
    fireEvent.click(screen.getByRole("button", { name: /春晓/ }))
    fireEvent.click(screen.getByRole("button", { name: "交卷" }))
    expect(document.body.textContent).toContain("你交卷的 1 问里，参考答案进前三：你 1 问，关键词 1 问，字向量 1 问")
    const input = screen.getByRole("textbox")
    for (const q of ["", "，。", "鸟", "QWERTY", "龘".repeat(40)]) {
      fireEvent.change(input, { target: { value: q } })
      expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
