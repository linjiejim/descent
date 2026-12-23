import { describe, expect, it } from "vitest"
import { gaps } from "@/widgets/interpretability/superposition-core"
import { PENTAGON, film } from "./Film"
import script from "./film.json"

describe("叠加 film", () => {
  it("draws a pentagon and does not answer the prediction", () => {
    expect(gaps(PENTAGON).every((g) => g > 67 && g < 77)).toBe(true)
    const all = script.lines.map((l) => l.text).join("")
    expect(all).not.toMatch(/垂直|只留|丢掉/)
  })
  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
