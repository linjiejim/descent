import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { AiForResearchLab } from "./AiForResearchLab"
import { CASES, MACHINE, MODEL, PERSON, tally } from "./ai-for-research-cases"

describe("frontier/ai-for-research", () => {
  it("has five or six cards, each with a source to open", () => {
    expect(CASES.length).toBe(5)
    for (const c of CASES) {
      expect(c.links.length).toBeGreaterThan(0)
      expect(c.steps.length).toBeGreaterThanOrEqual(4)
    }
  })

  it("supports what the summary says: framing is always a person's, in these five", () => {
    expect(tally(0)).toEqual([5, 0, 0])
    expect(tally(1)[PERSON]).toBe(0)
    expect(tally(1)[MODEL]).toBeGreaterThan(0)
    expect(tally(2)).toEqual([1, 0, 2])
    expect(tally(4)).toEqual([2, 0, 1])
    expect(tally(3)[MACHINE]).toBe(2)
    expect(tally(3)[PERSON]).toBeGreaterThan(0)
  })

  it("plays all cards to the summary table", () => {
    const { container } = render(
      <TooltipProvider>
        <AiForResearchLab />
      </TooltipProvider>,
    )
    expect(container.querySelector("table")).toBeNull()
    for (let i = 0; i < CASES.length; i++) {
      fireEvent.click(screen.getAllByRole("button", { name: "人" })[0])
      fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
      if (i < CASES.length - 1) fireEvent.click(screen.getByRole("button", { name: "下一张" }))
    }
    expect(container.querySelector("table")).not.toBeNull()
    expect(container.textContent).toContain("5 / 5")
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
  })
})
