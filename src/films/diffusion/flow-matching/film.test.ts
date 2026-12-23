import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/diffusion/FlowRaceLab"
import { bend } from "@/widgets/diffusion/flow-core"
import { REFLOW, RING, STRAIGHT, VELOCITY } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("流匹配与少步采样 film", () => {
  it("the displayed velocity has both components in one coordinate system", () => {
    expect(VELOCITY[0]).toBeCloseTo(0.141, 3)
    expect(VELOCITY[1]).toBeCloseTo(1.492, 3)
    expect(Math.hypot(...VELOCITY)).toBeCloseTo(1.498, 3)
    expect(RING.distance).toBeLessThan(0.05)
    expect(all).toContain("方向和快慢")
  })

  it("conditions the mean velocity on shape, time and position", () => {
    expect(all).toMatch(/固定形状后，同一时刻.*同一位置/)
    expect(all).toContain("速度向量的平均")
    expect(all).toContain("时刻不同，速度就可以不同")
  })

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
