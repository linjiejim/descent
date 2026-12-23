import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { AgiAsiLab } from "./AgiAsiLab"
import { CARDS, LENSES, MAX_PICKS, agrees } from "./agi-asi-cards"

describe("frontier/agi-asi", () => {
  it("has six cards, one or two lenses each, every lens used", () => {
    expect(CARDS.length).toBe(6)
    for (const c of CARDS) {
      expect(c.lenses.length).toBeGreaterThanOrEqual(1)
      expect(c.lenses.length).toBeLessThanOrEqual(MAX_PICKS)
    }
    expect(new Set(CARDS.flatMap((c) => c.lenses)).size).toBe(LENSES.length)
    expect(agrees([2, 1], CARDS[2])).toBe(true)
    expect(agrees([1], CARDS[2])).toBe(false)
  })

  it("counts both task length and independence for METR", () => {
    const horizon = CARDS.find((card) => card.id === "horizon")!
    expect(agrees([0, 2], horizon)).toBe(true)
    expect(agrees([2, 0], horizon)).toBe(true)
    expect(agrees([0], horizon)).toBe(false)
  })

  it("does not name the source before the reveal, and plays to the end", () => {
    const { container } = render(
      <TooltipProvider>
        <AgiAsiLab />
      </TooltipProvider>,
    )
    expect(container.textContent).not.toContain("Morris")
    for (let i = 0; i < CARDS.length; i++) {
      fireEvent.click(screen.getByRole("button", { name: "看能力" }))
      fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
      if (i < CARDS.length - 1) fireEvent.click(screen.getByRole("button", { name: "下一段" }))
    }
    expect(container.textContent).toContain("6 / 6")
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
  })
})
