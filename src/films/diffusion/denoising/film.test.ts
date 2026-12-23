import { describe, expect, it } from "vitest"
import { LAB_TITLE, SPACINGS } from "@/widgets/diffusion/DenoiseTimeLab"
import { PIXELS } from "@/widgets/diffusion/mnist-core"
import { shapeDistance } from "@/widgets/diffusion/points-core"
import { FILM_RUN, ONE } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("学会去噪 film", () => {
  it("its 20-step run really does end on the ring", () => {
    expect(FILM_RUN.frames).toHaveLength(21)
    expect(all).toContain("20 步走完")
    expect(shapeDistance(FILM_RUN.frames[20], "ring")).toBeLessThan(0.05)
  })

  it("the one-point example: the net's guess brings the point back near the clean one", () => {
    const d = Math.hypot(ONE.back[0] - ONE.x0[0], ONE.back[1] - ONE.x0[1])
    const before = Math.hypot(ONE.x[0] - ONE.x0[0], ONE.x[1] - ONE.x0[1])
    expect(d).toBeLessThan(before / 2)
  })

  it("names things as the page does and keeps the prediction off the soundtrack", () => {
    expect(LAB_TITLE).toContain("时间轴")
    expect(SPACINGS).toHaveLength(3)
    expect(all).toContain("三种")
    expect(PIXELS).toBe(196)
    expect(all).not.toMatch(/噪声小时走得细|噪声大时走得细/)
  })
})
