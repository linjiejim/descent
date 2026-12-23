/** retrieval/rag: the recorded runs were sent what the page shows, and the numbers quoted are the recorded ones. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import raw from "../../../public/data/retrieval/rag.raw.json"
import { RagLab } from "./RagLab"
import { HANDBOOK, ITEMS, grade, itemOf } from "./rag-handbook"
import { CHUNKS, answerPrompt, rerankPrompt, type Size } from "./rag-pipeline"
import { CASE_IDS, RUNS, rightCount, stagesOf } from "./rag-core"

const SIZE_IDS: Size[] = ["small", "medium", "large"]

describe("rag", () => {
  it("every key phrase is in a paragraph the question needs", () => {
    for (const item of ITEMS)
      for (const f of item.facts) expect(HANDBOOK.some((s) => item.need.includes(s.id) && s.text.includes(f)), `${item.id}: ${f}`).toBe(true)
  })
  it("grades both halves of a two-part question", () => {
    expect(grade("drill", "押金 200 元。").ok).toBe(false)
    expect(grade("drill", "押金两百元，借三天。").ok).toBe(true)
    expect(grade("senior", "免年费。借梯子的押金要交。").ok).toBe(false)
    for (const item of ITEMS) expect(grade(item.id, "").ok).toBe(false)
  })
  it("packs whole sentences even above the target", () => {
    expect(CHUNKS.small).toHaveLength(28)
    expect(Math.max(...CHUNKS.small.map((c) => c.text.length))).toBe(45)
    expect(CHUNKS.small.filter((c) => c.text.length > 30)).toHaveLength(9)
    expect(CHUNKS.small.filter((c) => c.from.includes("p13")).map((c) => c.text)).toEqual([
      "【预约】" + HANDBOOK.find((s) => s.id === "p13")!.text,
    ])
  })
  it("needs both the closure day and the extension for Monday", () => {
    expect(itemOf("monday").facts).toEqual(["每周一和法定节假日闭馆", "顺延到下一个开放日"])
    for (const size of SIZE_IDS) expect(stagesOf(size, "monday")).toMatchObject({ needed: 2, recalled: 2, kept: 2 })
  })
  it("sent exactly what the page rebuilds, in 56 calls, none cut off", () => {
    expect(RUNS.totalCalls).toBe(56)
    for (const run of raw.runs.filter((r) => r.variant !== "none")) {
      const size = run.variant as Size
      const s = stagesOf(size, run.case)
      const q = itemOf(run.case).text
      const texts = s.candidates.map((c) => CHUNKS[size][c.i].text)
      const sent = run.stages.map((st) => (st.run.calls[0].request as any).messages.at(-1).content)
      expect(sent).toEqual([rerankPrompt(q, texts), answerPrompt(q, s.picks.map((k) => texts[k]))])
    }
    expect(JSON.stringify(raw)).not.toContain('"finish_reason":"length"')
  })
  it("grades the recorded answers the same today", () => {
    for (const t of RUNS.trials) expect(grade(t.case, t.answer).ok, `${t.variant} ${t.case}`).toBe(t.ok)
  })
  it("totals and where the small chunks lose", () => {
    expect([...SIZE_IDS.map(rightCount), rightCount("none")]).toEqual([5, 8, 8, 0])
    const lost = CASE_IDS.filter((id) => !stagesOf("small", id).trial.ok).map((id) => [id, stagesOf("small", id).recalled, stagesOf("small", id).kept])
    expect(lost).toEqual([
      ["generator", 3, 2],
      ["course", 2, 2],
      ["senior", 3, 2],
    ])
  })
  it("walks the four steps at every size", () => {
    render(<TooltipProvider><RagLab /></TooltipProvider>)
    for (const label of [/小块/, /大块/, /中块/]) {
      fireEvent.click(screen.getByRole("button", { name: label }))
      for (const n of ["1 切块", "2 召回", "3 重排", "4 生成"]) {
        fireEvent.click(screen.getByRole("button", { name: n }))
        expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
      }
    }
    cleanup()
  })
})
