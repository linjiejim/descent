import { describe, expect, it } from "vitest"
import { LAB_TITLE, SPACINGS, run } from "@/widgets/diffusion/DenoiseTimeLab"
import { PIXELS } from "@/widgets/diffusion/mnist-core"
import { levels, mixCoefficients, shapeDistance } from "@/widgets/diffusion/points-core"
import { FILM_RUN, ONE } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("学会去噪 film", () => {
  it("its 20-step run really does end on the ring", () => {
    expect(FILM_RUN.frames).toHaveLength(21)
    expect(all).toContain("20 步走完")
    expect(shapeDistance(FILM_RUN.frames[20], "ring")).toBeLessThan(0.05)
  })

  it("starts below pure noise and reaches zero even in one step", () => {
    expect(levels(1, "even")).toEqual([0.98, 0])
    expect(mixCoefficients(levels(1, "even")[0]).c).toBeCloseTo(0.03141, 5)
    expect(Math.max(...run("ring", 1, "even").frames[1].map(Math.abs))).toBe(2.5)
  })

  it("mixing coefficients have unit squared sum, not unit sum", () => {
    const { c, s } = mixCoefficients(0.5)
    expect(c * c + s * s).toBeCloseTo(1)
    expect(c + s).toBeCloseTo(Math.SQRT2)
  })

  it("a fixed noise error has a larger effect on the clean point at higher noise", () => {
    const amplification = (u: number) => {
      const { c, s } = mixCoefficients(u)
      return s / c
    }
    expect(amplification(0.9)).toBeGreaterThan(amplification(0.25))
  })

  it("uses the unscaled component MSE, not the distance between arrow tips", () => {
    expect(ONE.loss).toBeCloseTo(0.004405, 6)
    expect(ONE.loss).toBeCloseTo(Math.hypot(ONE.guess[0] - ONE.eps[0], ONE.guess[1] - ONE.eps[1]) ** 2 / 2, 8)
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
