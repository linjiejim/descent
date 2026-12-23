/** agent-systems/super-agent: the hand-written rules. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { SuperAgentLab } from "./SuperAgentLab"
import { FEATURES, MEANINGS, NONE, handled, outcome } from "./super-agent-core"

const ALL = { events: true, workers: true, durable: true, channels: true }

describe("super-agent", () => {
  it("needs all four switches for all four events", () => {
    expect(handled(ALL)).toBe(4)
    expect(handled(NONE)).toBe(0)
    for (const f of FEATURES) expect(handled({ ...ALL, [f.id]: false })).toBeLessThan(4)
    expect(handled({ ...ALL, events: false })).toBe(0)
    expect(outcome({ ...ALL, workers: false }, 1).ok).toBe(false)
    expect(MEANINGS).toHaveLength(4)
  })
  it("plays through", () => {
    render(<TooltipProvider><SuperAgentLab /></TooltipProvider>)
    for (const f of FEATURES) fireEvent.click(screen.getByRole("checkbox", { name: f.label }))
    fireEvent.click(screen.getByRole("button", { name: "推第一件事" }))
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "下一件" }))
    expect(document.body.textContent).toContain("接住了 4 / 4 件")
    cleanup()
  })
})
