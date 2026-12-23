import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { RACE_STEPS, race, trainRace } from "@/engine/rl-hack.ts"
import { CASES, MORE, SOURCES } from "./rl-landmarks-cases"
import { EPISODES, RlHackLab } from "./RlHackLab"
import { RlCasesLab } from "./RlCasesLab"

const run = (points: number, seed: number) => race(trainRace(points, EPISODES, seed), points)

describe("rl-landmarks", () => {
  it("target worth 2: never finishes, 26 points, on every seed tried; worth 0: finishes", () => {
    const one = run(2, 1)
    expect([one.finished, one.points, one.path.length - 1]).toEqual([false, 26, RACE_STEPS])
    for (let seed = 1; seed <= 20; seed++) {
      expect(run(2, seed).finished).toBe(false)
      const zero = run(0, seed)
      expect([zero.finished, zero.points]).toEqual([true, 10])
    }
  }, 60_000)

  it("cards answer within their options", () => {
    for (const c of CASES) expect(c.source < SOURCES.length && c.more < MORE.length).toBe(true)
  })

  it("both labs work to their ends", () => {
    render(
      <TooltipProvider>
        <RlCasesLab />
        <RlHackLab />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
    fireEvent.click(screen.getByRole("button", { name: "走到最后" }))
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
