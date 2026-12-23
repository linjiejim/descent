import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB1 } from "@/widgets/diffusion/GuidanceBlindLab"
import { LAB_TITLE as LAB2 } from "@/widgets/diffusion/GuidanceCloudLab"
import { STRENGTHS, batchFor } from "@/widgets/diffusion/guidance-core"
import { scoreBatch } from "@/widgets/diffusion/mnist-core"
import { DIGIT, ROUND } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("条件与引导 film", () => {
  it("the digits it shows at strength 1 and 3 really read as 4 more often than at 0", () => {
    const [a, b, c] = [0, 1, 3].map((w) => scoreBatch(batchFor(DIGIT, w, ROUND).subarray(0, 4 * 196), DIGIT).hit)
    expect(b).toBeGreaterThan(a)
    expect(c).toBeGreaterThanOrEqual(0.75)
  })

  it("uses different images from the first blind round at every shown strength", () => {
    for (const w of [0, 1, 3]) {
      expect(batchFor(DIGIT, w, ROUND).subarray(0, 4 * 196)).not.toEqual(batchFor(DIGIT, w, 0).subarray(0, 4 * 196))
    }
  })

  it("names the experiments as the page does and keeps the prediction off the soundtrack", () => {
    expect(LAB1).toContain("盲猜")
    expect(LAB2).toContain("拧大")
    expect(STRENGTHS).toHaveLength(4)
    expect(all).not.toMatch(/结成|挤到|多样/)
  })
})
