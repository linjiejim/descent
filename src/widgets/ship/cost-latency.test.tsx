/** ship/cost-latency: the arithmetic, the goal and the lab. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { CostLatencyLab } from "./CostLatencyLab"
import { ANSWER, LENGTH_RATIO, SPEED, START, bill, checks, latencyMs, passes, requestCost } from "./cost-latency-core"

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
    expect(SPEED.flash.perSec).toBeCloseTo(160.26, 2)
    expect(SPEED.pro.perSec).toBeCloseTo(86.75, 2)
    expect(bill(ANSWER).total).toBeCloseTo(1828.76, 1)
    expect(Math.round(SPEED.pro.perSec)).toBe(87)
  })
  it("has a solution and a failing start", () => {
    expect(passes(START)).toBe(false)
    expect(passes(ANSWER)).toBe(true)
    expect(bill(ANSWER).perDay).toBeCloseTo(4.28, 2)
    expect(bill({ ...ANSWER, cached: false }).perDay).toBeCloseTo(14.09, 2)
    expect(LENGTH_RATIO).toBeCloseTo(3.55, 1)
  })
  it("names the volume requirement when a cheap plan serves too few requests", () => {
    const small = { ...ANSWER, daily: 1000 }
    expect(bill(small).perDay).toBeCloseTo(0.214, 3)
    expect(checks(small).find((c) => c.id === "cost")).toMatchObject({
      ok: false,
      text: "每天至少处理 2 万次请求，且总费用不超过 5 美元",
    })
  })
  it("lab plays", () => {
    render(<TooltipProvider><CostLatencyLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).toContain("过关")
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
    cleanup()
  })
})
