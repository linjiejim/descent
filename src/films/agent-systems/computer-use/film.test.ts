/** The 电脑操作 film names the lab as the page does and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent-systems/ComputerUseLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("电脑操作 film", () => {
  it("does not give the lab away", () => {
    expect(all).not.toMatch(/来回|松会议室|绕圈/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("只看屏幕，订一间会议室")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
