/** agent-systems/multi-agent: the recorded numbers the page and the film rest on. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { MultiAgentLab } from "./MultiAgentLab"
import { CAPPED, TOTAL_CALLS, run } from "./multi-agent-core"

describe("multi-agent", () => {
  it("compares the two set-ups", () => {
    const pick = (s: ReturnType<typeof run>) => [s.calls, s.input, s.got, s.of]
    expect(pick(run("single", "camps"))).toEqual([3, 3317, 16, 16])
    expect(pick(run("team", "camps"))).toEqual([15, 10682, 16, 16])
    expect(pick(run("single", "parcel"))).toEqual([6, 4470, 4, 4])
    expect(pick(run("team", "parcel"))).toEqual([6, 3301, 0, 4])
    expect([CAPPED.calls, CAPPED.input, CAPPED.got, CAPPED.subagents]).toEqual([23, 28164, 4, 4])
    expect(run("team", "camps").ms).toBeGreaterThan(run("single", "camps").ms)
    expect(run("single", "camps").trial.steps[1].calls.filter((c) => c.name === "read_page")).toHaveLength(12)
    expect(TOTAL_CALLS).toBe(53)
  })
  it("has every subagent of the capped run stopped by the cap", () => {
    expect(run("team", "parcel").subagents).toBe(1)
    expect(run("team", "parcel").trial.steps.filter((s) => s.stage === "子代理 1")).toHaveLength(4)
  })
  it("plays a round", () => {
    render(<TooltipProvider><MultiAgentLab /></TooltipProvider>)
    for (const q of ["哪边输入的 token 多？", "哪边先做完？", "哪边答出的项多？"]) fireEvent.click(screen.getByRole("group", { name: q }).querySelector("button")!)
    fireEvent.click(screen.getByRole("button", { name: "开记录" }))
    expect(document.body.textContent).toContain("三样里押中")
    fireEvent.click(screen.getByRole("button", { name: "追一个破损包裹" }))
    fireEvent.click(screen.getByRole("button", { name: "直接看记录" }))
    fireEvent.click(screen.getByRole("button", { name: "看补录（上限 12 次，分工也变了）" }))
    expect(document.body.textContent).toContain("答全了")
    cleanup()
  })
})
