/** retrieval/rag-failures: the four cases are what was recorded, and the checks say what the page says. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import raw from "../../../public/data/retrieval/rag-failures.raw.json"
import fixRaw from "../../../public/data/retrieval/rag-failures-fix.raw.json"
import { RagFailuresLab } from "./RagFailuresLab"
import { HARD, gradeHard, passages } from "./rag-failures-cases"
import { answerPrompt } from "./rag-pipeline"
import { CALLS, CASES, KINDS, hardFailed, hardTotal, inMaterial } from "./rag-failures-core"

describe("rag failures", () => {
  it("does not let an answer that opens with the opposite verdict through", () => {
    expect(gradeHard("h-gen", "要交逾期费。……因此不交逾期费。").ok).toBe(false)
    expect(gradeHard("h-gen", "不用交逾期费。").ok).toBe(true)
    for (const c of HARD) expect(gradeHard(c.id, "").ok).toBe(false)
  })
  it("requires separate conclusions for used and unused bits", () => {
    expect(gradeHard("h-bits", "用过的耗材不回收。").ok).toBe(false)
    expect(gradeHard("h-bits", "没用过的能不能退，手册没写。").ok).toBe(false)
    expect(gradeHard("h-bits", "用过的不能退，没用过的手册没规定。").ok).toBe(true)
    expect(gradeHard("h-bits", HARD.find((c) => c.id === "h-bits")!.answer).ok).toBe(true)
  })
  it("sent what the page shows", () => {
    const three = raw.runs.find((r) => r.case === "h-three")!
    const q = HARD.find((c) => c.id === "h-three")!.text
    expect((three.stages[0].run.calls[0].request as any).messages.at(-1).content).toBe(answerPrompt(q, passages("full", q)))
    expect(CALLS).toBe(19)
    for (const r of [raw, fixRaw]) expect(JSON.stringify(r)).not.toContain('"finish_reason":"length"')
  })
  it("has one failure of each kind, all really wrong", () => {
    expect(CASES.map((c) => c.kind).sort()).toEqual([...KINDS].sort())
    expect(CASES.map((c) => [c.kind, c.ok, inMaterial(c), c.needed.length, c.fixed.ok])).toEqual([
      ["答案拼错", false, 4, 4, true],
      ["没召回", false, 1, 3, true],
      ["资料过期", false, 1, 2, true],
      ["召回了没用上", false, 3, 3, false],
    ])
    expect([hardFailed, hardTotal]).toEqual([3, 12])
  })
  it("spends the two looks and names a step", () => {
    render(<TooltipProvider><RagFailuresLab /></TooltipProvider>)
    for (let i = 1; i <= 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`案子 ${i}`) }))
      fireEvent.click(screen.getByRole("button", { name: "看给模型的资料" }))
      fireEvent.click(screen.getByRole("button", { name: "看索引目录" }))
      expect(screen.getByRole("button", { name: "看检索打分" })).toHaveProperty("disabled", true)
      expect(document.body.textContent).not.toContain("改一步再录一次")
      fireEvent.click(screen.getByRole("button", { name: /^没召回/ }))
      expect(document.body.textContent).toContain("改一步再录一次")
      expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    }
    expect(document.body.textContent).toContain("你指认了 4 案，对了 1 案")
    cleanup()
  })
})
