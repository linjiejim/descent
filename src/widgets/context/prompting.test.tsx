import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { PromptingLab } from "./PromptingLab"
import { RUNS, SCORES, judge, replyOf } from "./prompting-core"

describe("context/prompting record", () => {
  it("scores the combinations the way the page tells it", () => {
    expect(RUNS.totalCalls).toBe(56)
    expect(RUNS.runs.every((r) => r.finish === "stop")).toBe(true)
    const ok = Object.fromEntries(Object.entries(SCORES).map(([k, v]) => [k, v.ok]))
    expect(ok).toEqual({ "000": 0, "100": 0, "010": 5, "001": 7, "110": 5, "101": 7, "011": 7, "111": 7 })
    expect([SCORES["000"].readable, SCORES["100"].readable, SCORES["010"].readable]).toEqual([0, 0, 7])
  })
  it("fails format-only on the two house conventions", () => {
    expect(replyOf("010", "wrong")).toContain("质量")
    expect(replyOf("010", "promo")).toContain("dd30901")
  })
  it("does not clean a reply up before reading it", () => {
    expect(judge('```json\n{"order_id":null,"category":"其他","action":"无"}\n```', { order_id: null, category: "其他", action: "无" }).readable).toBe(false)
  })
  it("sends what the switches say", () => {
    const { container } = render(<PromptingLab />)
    fireEvent.click(screen.getByRole("button", { name: "示例" }))
    fireEvent.click(screen.getByRole("button", { name: "发出去" }))
    expect(container.textContent).toContain("三个字段全对 7 / 7")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})
