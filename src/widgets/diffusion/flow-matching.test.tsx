import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { FlowRaceLab } from "./FlowRaceLab"
import { bend, walk } from "./flow-core"
import { TEXT_NUMBERS } from "./FlowNum"

describe("流匹配与少步采样", () => {
  it("numbers the lesson quotes", () => {
    expect([TEXT_NUMBERS.straight1(), TEXT_NUMBERS.diffusion1(), TEXT_NUMBERS.straight6(), TEXT_NUMBERS.diffusion6(), TEXT_NUMBERS.reflow1()]).toEqual(["1.01", "0.43", "0.050", "0.062", "0.046"])
  })

  it("one straight step lands near the middle; a reflowed one lands on the ring", () => {
    const radius = (p: Float32Array) => Array.from({ length: p.length / 2 }, (_, i) => Math.hypot(p[2 * i], p[2 * i + 1])).reduce((a, b) => a + b, 0) / (p.length / 2)
    expect(radius(walk("straight", "ring", 1).end)).toBeLessThan(0.2)
    expect(radius(walk("reflow", "ring", 1).end)).toBeGreaterThan(1)
  })

  it("reflowed routes are straighter", () => {
    expect(bend(walk("reflow", "ring", 30).frames)).toBeLessThan(bend(walk("straight", "ring", 30).frames))
  })

  it("renders both ends of the step slider without NaN", () => {
    const { container } = render(
      <TooltipProvider>
        <FlowRaceLab />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: "加上「拉直过一次」" }))
    for (const v of ["0", "9"]) {
      fireEvent.change(screen.getByRole("slider"), { target: { value: v } })
      expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
