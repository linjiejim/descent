/** agent-systems/long-running: what the three recordings show. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { LongRunningLab } from "./LongRunningLab"
import { RUNS, firstOff, firstWrongPrice, prices, stepsOf, totals, windowOf, wrongItems } from "./long-running-core"
import { NOTICE } from "./long-running-shop"

describe("long-running", () => {
  it("has the numbers the page tells", () => {
    expect(RUNS.totalCalls).toBe(38)
    expect([totals("trim").calls, totals("trim").input, totals("trim").wrong]).toEqual([18, 13218, 3])
    expect([totals("note").calls, totals("note").input, totals("note").wrong]).toEqual([11, 12474, 0])
    expect([totals("full").calls, totals("full").input, totals("full").wrong]).toEqual([9, 7327, 1])
  })
  it("goes off at the re-done item, with nothing wrong before it", () => {
    expect(wrongItems("trim", 7)).toEqual([])
    expect(prices("trim", 8)).toEqual(prices("trim", 7))
    expect(firstWrongPrice("trim")).toBe(10)
    expect(windowOf(10).some((s) => s.say.includes("联名"))).toBe(true)
    expect(firstOff("trim")).toBe(7)
    expect(stepsOf("trim")[7].set).toEqual({ id: "P01", price: 64 })
    expect(firstOff("note")).toBe(-1)
    expect(wrongItems("full").map((i) => i.id)).toEqual(["P10"])
    expect(wrongItems("trim").map((i) => i.id)).toEqual(["P04", "P07", "P10"])
    for (const s of stepsOf("trim").slice(0, 7)) expect(prices("trim", 7)[s.set!.id]).toBe(s.set!.price)
  })
  it("shows the window the call was sent", () => {
    expect(windowOf(2).map((t) => t.result).join("")).toContain(NOTICE)
    expect(windowOf(10).map((t) => t.result).join("")).not.toContain(NOTICE)
  })
  it("plays a round", () => {
    render(<TooltipProvider><LongRunningLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "查这一步收到了什么" }))
    fireEvent.click(screen.getByRole("button", { name: "指认这一步" }))
    expect(document.body.textContent).toContain("第 8 步第一次重复改价")
    fireEvent.click(screen.getByRole("button", { name: "整段都带着" }))
    cleanup()
  })
})
