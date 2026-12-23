/** ship/cost-latency: the arithmetic, the goal and the lab. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { CostLatencyLab } from "./CostLatencyLab"
import { ANSWER, LENGTH_RATIO, SPEED, START, bill, latencyMs, passes, requestCost } from "./cost-latency-core"

describe("cost and latency", () => {
  it("prices one request", () => {
    expect(requestCost("flash", { hit: 2000, miss: 100 }, 200)).toBeCloseTo(0.000141, 9)
    expect(requestCost("flash", { hit: 2000, miss: 100 }, 200, true)).toBeCloseTo(0.000282, 9)
  })
  it("splits waiting in two", () => {
    const l = latencyMs("flash", 1)
    expect(l.total).toBe(SPEED.flash.firstMs)
    expect(latencyMs("flash", 200).total).toBeGreaterThan(l.total)
    expect(SPEED.flash.firstMs).toBe(286)
    expect(Math.round(SPEED.pro.perSec)).toBe(87)
  })
  it("has a solution and a failing start", () => {
    expect(passes(START)).toBe(false)
    expect(passes(ANSWER)).toBe(true)
    expect(bill(ANSWER).perDay).toBeCloseTo(4.28, 2)
    expect(bill({ ...ANSWER, cached: false }).perDay).toBeCloseTo(14.09, 2)
    expect(LENGTH_RATIO).toBeCloseTo(3.55, 1)
  })
  it("lab plays", () => {
    render(<TooltipProvider><CostLatencyLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).toContain("过关")
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
    cleanup()
  })
})
