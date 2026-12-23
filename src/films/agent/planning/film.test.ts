/** The 规划 film names the labs as the page does and gives away no recorded outcome. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/PlanningCatchLab"
import { RUNS_TITLE } from "@/widgets/agent/PlanningRunsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("规划 film", () => {
  it("does not give the prediction away", () => {
    expect(all).not.toMatch(/切断|截断|1024/)
  })
  it("names the labs and has its poster inside", () => {
    expect([LAB_TITLE, RUNS_TITLE]).toEqual(["这个答案错在哪一条", "五种做法，五道题"])
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
