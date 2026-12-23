import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/diffusion/FlowRaceLab"
import { bend } from "@/widgets/diffusion/flow-core"
import { REFLOW, STRAIGHT } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("流匹配与少步采样 film", () => {
  it("the routes it calls curved are longer than the reflowed ones it calls straight", () => {
    expect(bend(STRAIGHT.frames)).toBeGreaterThan(1.05)
    expect(bend(REFLOW.frames)).toBeLessThan(bend(STRAIGHT.frames))
  })

  it("names the experiment as the page does and keeps the prediction off the soundtrack", () => {
    expect(LAB_TITLE).toBe("步数往下减，看谁先坏")
    expect(all).toContain("50 减到 1")
    expect(all).not.toMatch(/中间一团|缩到中间|挤在中间/)
  })
})
