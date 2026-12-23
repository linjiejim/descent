/** agent-systems/agent-failures: the arithmetic and the dossier. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { ChainLab, IncidentLab } from "./AgentFailuresLab"
import { DOSSIER, GUARDS, chain, half } from "./agent-failures-core"

describe("agent-failures", () => {
  it("multiplies", () => {
    expect(chain(0.95, 20)).toBeCloseTo(0.3585, 4)
    expect(chain(0.95, 1)).toBeCloseTo(0.95)
    expect(chain(0.95, 20, 1)).toBeCloseTo(0.9512, 4)
    expect([half(0.95), half(0.99), half(1)]).toEqual([13, 68, Infinity])
    expect(chain(0.95, half(0.95))).toBeGreaterThanOrEqual(0.5)
    expect(chain(0.95, half(0.95) + 1)).toBeLessThan(0.5)
  })
  it("has one fact per defence", () => {
    expect(DOSSIER.find((d) => d.id === "spoof")!.fact).toMatch(/挑出.*1,300.*7%.*不能代表全部评测/)
    expect(new Set(DOSSIER.map((d) => d.guard)).size).toBe(GUARDS.length)
  })
  it("survives the ends and plays the case", () => {
    render(<TooltipProvider><ChainLab /><IncidentLab /></TooltipProvider>)
    for (const s of screen.getAllByRole("slider")) {
      fireEvent.keyDown(s, { key: "End" })
      fireEvent.keyDown(s, { key: "Home" })
    }
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).not.toContain("NaN")
    expect(document.body.textContent).toContain("第 4 条：打分和监控看过程")
    cleanup()
  })
})
