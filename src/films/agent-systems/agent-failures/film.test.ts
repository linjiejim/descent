/** The 出事 film names the labs as the page does, gives away no guess, and keeps to what happened. */
import { describe, expect, it } from "vitest"
import { LAB_CASE, LAB_CHAIN } from "@/widgets/agent-systems/AgentFailuresLab"
import { chain } from "@/widgets/agent-systems/agent-failures-core"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("出事 film", () => {
  it("does not give the guess away", () => {
    expect(all).not.toMatch(/三成|三十六|百分之三十六/)
    expect(Math.round(chain(0.9, 2) * 100)).toBe(81)
  })
  it("names the labs and has its poster inside", () => {
    expect([LAB_CHAIN, LAB_CASE]).toEqual(["二十步以后还剩多少", "一起事故，四处缺口"])
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
