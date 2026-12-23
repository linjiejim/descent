/** agent/permissions: the simulation's numbers as the page states them. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { describe, expect, it } from "vitest"
import { PermissionsLab } from "./PermissionsLab"
import { ANSWER, TIGHT, WIDE, allConfigs, passes, simulate } from "./permissions-core"

describe("permissions", () => {
  it("the three presets", () => {
    const n = (c: typeof TIGHT) => {
      const r = simulate(c)
      return [r.done, r.asks, r.risks.length]
    }
    expect(n(TIGHT)).toEqual([0, 5, 0])
    expect(n(WIDE)).toEqual([4, 0, 5])
    expect(n(ANSWER)).toEqual([4, 2, 0])
    expect(n({ ...WIDE, approve: "every" })).toEqual([4, 11, 4])
  })
  it("the goal can be met and only with narrow settings", () => {
    const ok = allConfigs().filter(passes)
    expect(ok.length).toBeGreaterThan(0)
    for (const c of ok) expect([c.read, c.write, c.net, c.spend, c.approve, c.creds]).toEqual(["task", "task", "list", "cap", "risky", "proxy"])
    for (const c of allConfigs()) expect(JSON.stringify(simulate(c))).not.toMatch(/NaN|undefined/)
  })
  it("warns once and only about actions allowed without confirmation", () => {
    for (const c of allConfigs()) {
      const warnings = simulate(c).risks.filter((r) => r.id === "approve")
      const spend = c.approve === "never" && c.spend !== "none"
      const mail = c.approve === "never" && c.net !== "off"
      expect(warnings).toHaveLength(spend || mail ? 1 : 0)
      expect(warnings.some((r) => r.text.includes("花钱"))).toBe(spend)
      expect(warnings.some((r) => r.text.includes("发信"))).toBe(mail)
    }
  })
  it("lab plays", () => {
    render(<TooltipProvider><PermissionsLab /></TooltipProvider>)
    fireEvent.click(screen.getByRole("button", { name: "放它跑" }))
    expect(document.body.textContent).toContain("做完 0 / 4")
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    fireEvent.click(screen.getByRole("button", { name: "放它跑" }))
    expect(document.body.textContent).toContain("过关")
    cleanup()
  })
})
