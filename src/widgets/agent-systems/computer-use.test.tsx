/** agent-systems/computer-use: the page app and the recorded numbers. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { ComputerUseLab } from "./ComputerUseLab"
import { apply, grade, start } from "./computer-use-app"
import { RUNS, trialOf } from "./computer-use-core"

describe("computer-use", () => {
  it("swallows clicks behind the popup and behind the form", () => {
    const s = start("popup")
    expect(apply(s, { kind: "click", x: 198, y: 70 }).date).toBe("12/28 周一")
    expect(grade(s).ok).toBe(false)
  })
  it("replays each recording to the verdict it was recorded with", () => {
    for (const t of RUNS.trials) expect(trialOf(t.case, t.variant as "shot" | "text").ok).toBe(t.ok)
  })
  it("includes the last observation in both the timeline and token total", () => {
    for (const raw of RUNS.trials) {
      const t = trialOf(raw.case, raw.variant as "shot" | "text")
      expect(t.steps).toHaveLength(t.modelCalls)
      expect(t.steps.reduce((total, s) => total + s.input, 0)).toBe(t.inputTokens)
      if (t.ok) {
        expect(t.steps.at(-1)!.actions).toEqual([])
        expect(t.steps.at(-1)!.report).toBe(raw.report)
        expect(raw.report).toContain("松会议室")
      }
    }
  })
  it("has the numbers the page tells", () => {
    expect(RUNS.totalCalls).toBe(34)
    const t = trialOf("plain", "shot")
    expect([t.ok, t.modelCalls, t.inputTokens]).toEqual([false, 14, 34629])
    expect(t.steps.slice(2).flatMap((s) => s.actions).every((action, i) => action.kind === "click" && action.x === (i % 2 ? 555 : 203))).toBe(true)
    expect([trialOf("plain", "text").modelCalls, trialOf("plain", "text").inputTokens]).toEqual([6, 8865])
  })
  it("lets the reader book by the screen-reader list", () => {
    render(<TooltipProvider><ComputerUseLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "用读屏文本操作" }))
    const press = (n: RegExp) => fireEvent.click(screen.getByRole("button", { name: n }))
    press(/^12\/29 周二 \(/)
    fireEvent.click(screen.getAllByRole("button", { name: /^16:00 \(/ })[1])
    press(/^输入框/)
    fireEvent.change(screen.getByLabelText("要打的字"), { target: { value: "季度复盘" } })
    press(/^打字$/)
    press(/^提交/)
    expect(document.body.textContent).toContain("你提交了：四个条件都对")
    press(/^看模型怎么做$/)
    expect(document.body.textContent).toContain("这一次没订成")
    press(/^先弹出公告$/)
    fireEvent.change(screen.getByRole("slider"), { target: { value: String(trialOf("popup", "shot").modelCalls) } })
    expect(document.body.textContent).toContain(trialOf("popup", "shot").report)
    cleanup()
  })
})
