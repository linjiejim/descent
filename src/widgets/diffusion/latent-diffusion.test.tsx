import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { Bars, LatentStations } from "./LatentStations"
import { LatentRoundTripLab } from "./LatentRoundTripLab"
import { conditionVector, conditionScale, extent, latentScale, MAX_NUDGE, pipeline, roundTrip, sdRatio } from "./latent-core"
import { classify } from "./mnist-core"

const read = (img: Float32Array) => {
  const p = classify(img)
  return p.indexOf(Math.max(...p))
}

describe("文生图系统", () => {
  it("the default run of the stations draws the digit asked for", () => {
    expect(read(pipeline(4, 4).image)).toBe(4)
  })

  it("each digit has its own condition vector of 128 numbers", () => {
    expect(conditionVector(0)).toHaveLength(128)
    expect(conditionVector(0)).not.toEqual(conditionVector(1))
  })

  it("changing the condition leaves all starting noise unchanged", () => {
    expect(pipeline(3, 4).frames[0]).toEqual(pipeline(4, 4).noise)
  })

  it("fixed scales include all digits and both ends of every slider", () => {
    for (let digit = 0; digit < 10; digit++) {
      expect(extent(conditionVector(digit))).toBeLessThanOrEqual(conditionScale)
      expect(extent(roundTrip(digit, 0, 0).latent) + MAX_NUDGE).toBeLessThanOrEqual(latentScale)
    }
    const { shownLatent } = roundTrip(3, 0, -4)
    expect(shownLatent[0]).toBeCloseTo(-5.422, 3)
    expect(Math.abs(shownLatent[0])).toBeGreaterThan(Math.abs(roundTrip(3, 0, -2).shownLatent[0]))
  })

  it("the bar grows between -2 and -4 instead of staying clipped", () => {
    const chart = (delta: number) => <Bars values={roundTrip(3, 0, delta).shownLatent} scale={latentScale} label="潜变量" color="currentColor" />
    const { container, rerender } = render(chart(-2))
    const height = () => Number(container.querySelector("rect")?.getAttribute("height"))
    const before = height()
    rerender(chart(-4))
    expect(height()).toBeGreaterThan(before)
    expect(height()).toBeLessThanOrEqual(38)
    cleanup()
  })

  it("Stable Diffusion's latent holds 48 times fewer numbers", () => {
    expect(sdRatio()).toBe(48)
  })

  it("renders every station and both slider ends without NaN", () => {
    const { container } = render(
      <TooltipProvider>
        <LatentStations />
        <LatentRoundTripLab />
      </TooltipProvider>,
    )
    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
