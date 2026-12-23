/** retrieval/rag-or-finetune: every card argues all four paths, and the bill is plain multiplication. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { RagOrFinetuneLab } from "./RagOrFinetuneLab"
import { CARDS, MANUAL, PATHS, bill } from "./rag-or-finetune-core"

describe("rag or finetune", () => {
  it("argues every path on every card, and one card has no single answer", () => {
    expect(CARDS).toHaveLength(6)
    for (const c of CARDS) for (const p of PATHS) expect(c.why[p].length).toBeGreaterThan(4)
    expect(CARDS.filter((c) => c.good.length > 1)).toHaveLength(1)
    expect(new Set(CARDS.flatMap((c) => c.good))).toEqual(new Set(PATHS))
  })
  it("adds up the day's input", () => {
    expect(bill(MANUAL.docTokens, MANUAL.perDay, 1_000_000)).toEqual({ long: 450_000_000, rag: 6_000_000, fits: true })
    expect(bill(1_000_000, 3000, 1_000_000).fits).toBe(false)
    expect(bill(7000, 1, 8000).fits).toBe(true)
    expect(bill(7001, 1, 8000).fits).toBe(false)
    expect(bill(1000, 10, 8000).rag).toBe(10_000)
    expect(bill(10_000_000, 1, 1_000_000).fits).toBe(false)
  })
  it("plays a card and pushes the sliders to both ends", () => {
    render(<TooltipProvider><RagOrFinetuneLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "长上下文" }))
    expect(document.body.textContent).toContain("你选的长上下文说得通")
    fireEvent.change(screen.getAllByRole("slider")[0], { target: { value: "4" } })
    expect(document.body.textContent).toContain("资料占满窗口，放不下问答")
    for (const s of screen.getAllByRole("slider")) for (const v of ["0", "99"]) fireEvent.change(s, { target: { value: v } })
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
