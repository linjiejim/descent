/** ship/review-ai: the planted mistakes, the record, and the labs. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { ReviewAiLab, ReviewAiRecord } from "./ReviewAiLab"
import { WRONG, reviewOf } from "./review-ai-core"

describe("review ai", () => {
  it("four wrong items", () => {
    expect(WRONG).toEqual([2, 3, 5, 7])
    expect(100 + 120 + 150).toBe(370)
  })
  it("the recorded reviews: the one with records names 3, 5, 7, 10 and not the total", () => {
    const listed = reviewOf("with-records").split("综上")[1]
    expect(listed).toMatch(/第 3 条.*第 5 条.*第 7 条.*第 10 条/)
    expect(reviewOf("with-records")).not.toContain("370")
    expect(reviewOf("blind")).not.toContain("370")
  })
  it("lab gives five checks", () => {
    render(<TooltipProvider><ReviewAiLab /><ReviewAiRecord /></TooltipProvider>)
    for (const n of [2, 3, 5, 7, 1]) fireEvent.click(screen.getByRole("button", { name: `查第 ${n} 条` }))
    expect(document.body.textContent).toContain("查出 4 / 4")
    expect((screen.getByRole("button", { name: "查第 4 条" }) as HTMLButtonElement).disabled).toBe(true)
    cleanup()
  })
})
