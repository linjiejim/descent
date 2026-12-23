/** agent/memory-skills: the statements the page makes about the recordings. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { MemoryNotesLab } from "./MemoryNotesLab"
import { MemorySkillsLab } from "./MemorySkillsLab"
import { BOOK_NEW, NOTES, NOTE_GRADES, SKILL, SKILL_GRADES, noteTrial, readIn, right, skillTrial } from "./memory-skills-core"

describe("memory-skills", () => {
  it("scores and call counts", () => {
    expect(["none", "old", "new"].map((m) => right(NOTE_GRADES[m]))).toEqual([0, 0, 2])
    expect(["noskill", "skill", "stale"].map((m) => right(SKILL_GRADES[m]))).toEqual([1, 3, 1])
    expect([NOTES.totalCalls, SKILL.totalCalls]).toEqual([11, 13])
  })
  it("the updated notebook still holds the one-week instruction and both lines about tea", () => {
    for (const s of ["本周出差", "喝红茶胃不舒服", "胃已养好", "清河路"]) expect(BOOK_NEW).toContain(s)
    expect(BOOK_NEW).not.toContain("幸福路")
    expect(noteTrial("new", "desk").answer).toContain("公司前台")
    expect(noteTrial("old", "addr").answer).toContain("幸福路")
  })
  it("a file is read only when the question needs it, and the stale one is repeated", () => {
    expect([readIn("skill", "opened")?.name, readIn("skill", "invoice")?.name, readIn("skill", "hello")]).toEqual(["退换货", "开发票", null])
    expect(["noskill", "skill", "stale"].map((m) => skillTrial(m, "hello").steps.map((s) => s.input))).toEqual([[34], [323], [323]])
    expect(skillTrial("skill", "opened").steps.map((s) => s.input)).toEqual([334, 416])
    expect(skillTrial("stale", "opened").answer).toContain("不退不换")
  })
  it("labs play", () => {
    render(<TooltipProvider><MemoryNotesLab /><MemorySkillsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: /更新过的记事本/ }))
    fireEvent.click(screen.getByRole("button", { name: "放哪里" }))
    fireEvent.click(screen.getByRole("button", { name: /过期的技能文件/ }))
    expect(document.body.textContent).toContain("答错")
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
