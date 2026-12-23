import { describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { DenoiseTimeLab, GOALS, run } from "./DenoiseTimeLab"
import { DenoiseDigitsLab } from "./DenoiseDigitsLab"
import { realPoints, shapeDistance } from "./points-core"
import { TEXT_NUMBERS } from "./DenoiseNum"

describe("学会去噪", () => {
  it("numbers the lesson quotes", () => {
    expect(TEXT_NUMBERS).toEqual({ one: "0.428", twenty: "0.043", real: "0.045" })
    expect(shapeDistance(realPoints("ring", 200, 1), "ring")).toBeLessThan(0.05)
  })

  it("both goals are reachable, and even spacing alone does not reach them", () => {
    expect(run("ring", GOALS.ring.steps, "clean").distance).toBeLessThanOrEqual(GOALS.ring.distance)
    expect(run("ring", GOALS.ring.steps, "even").distance).toBeGreaterThan(GOALS.ring.distance)
    expect(run("moons", GOALS.moons.steps, "clean").distance).toBeLessThanOrEqual(GOALS.moons.distance)
    expect(run("moons", GOALS.moons.steps, "even").distance).toBeGreaterThan(GOALS.moons.distance)
  })

  it("renders at both ends without NaN", () => {
    for (const steps of [1, 50]) expect(Number.isFinite(run("moons", steps, "noisy").distance)).toBe(true)
    const { container } = render(
      <TooltipProvider>
        <DenoiseTimeLab />
        <DenoiseDigitsLab />
      </TooltipProvider>,
    )
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
