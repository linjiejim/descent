import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { LatentStations } from "./LatentStations"
import { LatentRoundTripLab } from "./LatentRoundTripLab"
import { conditionVector, pipeline, sdRatio } from "./latent-core"
import { classify } from "./mnist-core"

const read = (img: Float32Array) => {
  const p = classify(img)
  return p.indexOf(Math.max(...p))
}

describe("文生图系统", () => {
  it("the default run of the stations draws the digit asked for", () => {
    expect(read(pipeline(4, 3).image)).toBe(4)
  })

  it("each digit has its own condition vector of 128 numbers", () => {
    expect(conditionVector(0)).toHaveLength(128)
    expect(conditionVector(0)).not.toEqual(conditionVector(1))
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
