import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { GuidanceBlindLab } from "./GuidanceBlindLab"
import { GuidanceCloudLab, guided } from "./GuidanceCloudLab"
import { STRENGTHS, blindRound } from "./guidance-core"
import { TEXT_NUMBERS } from "./GuidanceNum"

describe("条件与引导", () => {
  it("numbers the lesson quotes", () => {
    expect([TEXT_NUMBERS.hit0(), TEXT_NUMBERS.hit1(), TEXT_NUMBERS.hit3(), TEXT_NUMBERS.cov3(), TEXT_NUMBERS.cov8()]).toEqual(["13%", "93%", "100%", "100%", "83%"])
  })

  it("counts points and reference positions separately, and stronger can miss more", () => {
    const { on, covered } = guided("ring", 8)
    expect(on).toBe(194 / 200)
    expect(covered).toBe(66 / 80)
    expect(guided("moons", 8).on).toBeLessThan(guided("moons", 3).on)
  })

  it("a round holds each strength once", () => {
    for (let r = 0; r < 3; r++) expect(blindRound(r).map((b) => b.strength).sort((a, b) => a - b)).toEqual(STRENGTHS)
  })

  it("both ends of the slider draw numbers", () => {
    for (const w of [0, 8]) for (const s of ["moons", "ring"] as const) expect(Number.isFinite(guided(s, w).covered)).toBe(true)
  })

  it("plays a blind round without NaN", () => {
    const { container } = render(
      <TooltipProvider>
        <GuidanceBlindLab />
        <GuidanceCloudLab />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(container.textContent).toContain("分类器认成")
    fireEvent.click(screen.getByRole("button", { name: "下一局" }))
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
