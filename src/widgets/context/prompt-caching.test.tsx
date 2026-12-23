import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { PromptCachingLab } from "./PromptCachingLab"
import { ORDERS, RUNS, costPerDay, manualFirst, recordedMessage, runOf, sequenceOf, steadyOf } from "./prompt-caching-core"
import raw from "../../../public/data/context/prompt-caching.raw.json"

describe("context/prompt-caching record", () => {
  it("hits from the second request only when the manual comes first", () => {
    expect(RUNS.totalCalls).toBe(26)
    for (const o of ORDERS) {
      const hits = sequenceOf(o).map((r) => r.cacheHit)
      expect(hits, o.join()).toEqual(o[0] === "manual" ? [0, 640, 640, 640] : [0, 0, 0, 0])
    }
    expect([runOf("edit").cacheHit, runOf("same").cacheHit, runOf("mtq-1").input]).toEqual([0, 640, 831])
  })
  it("quotes the input range and reproduces the recorded messages including manual codes", () => {
    expect(manualFirst).toEqual({ min: 828, max: 831, hit: 640 })
    for (const o of ORDERS) {
      sequenceOf(o).forEach((r, i) => {
        expect(recordedMessage(o, i)).toBe(raw.calls.find((c) => c.id === r.id)!.request.messages[0].content)
      })
    }
  })
  it("costs less with the fixed part first", () => {
    expect(steadyOf(ORDERS[0]).share).toBeGreaterThan(0.7)
    expect(costPerDay(ORDERS[0], 10000)).toBeLessThan(costPerDay(ORDERS[2], 10000) / 2)
  })
  it("has no broken readout at either end", () => {
    const { container } = render(<PromptCachingLab />)
    fireEvent.click(screen.getByRole("button", { name: "连发 4 次" }))
    for (const input of container.querySelectorAll('input[type="range"]')) for (const v of ["0", "9999999"]) fireEvent.change(input, { target: { value: v } })
    expect(container.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })
})
