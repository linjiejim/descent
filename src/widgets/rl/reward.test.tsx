import { describe, expect, it } from "vitest"
import { fireEvent, render, screen, cleanup } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { makeBandit, runBandit, pull, emptyPlay } from "@/engine/rl-bandit.ts"
import { LONG, PLAYERS, PULLS, averageBest, averageOf, averageEps } from "./reward-core"
import { RewardBanditLab } from "./RewardBanditLab"
import { RewardAverageLab } from "./RewardAverageLab"

const at = (v: number[], n: number) => v[n - 1].toFixed(1)

describe("reward", () => {
  it("the averages the page quotes", () => {
    expect([at(averageOf("greedy"), PULLS), at(averageOf("eps"), PULLS), at(averageOf("ucb"), PULLS)]).toEqual(["17.3", "18.0", "19.0"])
    expect([at(averageOf("greedy"), LONG), at(averageOf("eps"), LONG), at(averageOf("ucb"), LONG)]).toEqual(["116.1", "134.5", "141.6"])
    expect(averageBest(LONG).toFixed(1)).toBe("152.2")
    expect(Number.isFinite(averageEps(0)[199] + averageEps(1)[199])).toBe(true)
  })

  it("the same machine pays the same for everyone", () => {
    const env = makeBandit(3, 5, PULLS)
    let play = emptyPlay(5)
    for (let i = 0; i < 5; i++) play = pull(env, play, 2)
    expect(play.rewards).toEqual(env.table[2].slice(0, 5))
    expect(runBandit(env, PLAYERS.ucb.policy, PULLS).arms.length).toBe(PULLS)
  })

  it("the race reveals the machines only at the end", () => {
    render(
      <TooltipProvider>
        <RewardBanditLab />
      </TooltipProvider>,
    )
    expect(screen.queryByText(/真实/)).toBeNull()
    for (let i = 0; i < PULLS; i++) fireEvent.click(screen.getByRole("button", { name: "拉 1 号机器" }))
    expect(screen.getAllByText(/真实/).length).toBeGreaterThanOrEqual(5)
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined/)
    fireEvent.click(screen.getByRole("button", { name: "换一组机器" }))
    expect(screen.queryByText(/真实 /)).toBeNull()
    cleanup()
    render(
      <TooltipProvider>
        <RewardAverageLab />
      </TooltipProvider>,
    )
    cleanup()
  })
})
