import { describe, expect, it } from "vitest"
import { CHARS, film } from "./Film"
import script from "./film.json"

describe("回路 film", () => {
  it("draws the patching prompt and keeps the predictions off the soundtrack", () => {
    expect(CHARS.join("")).toBe("甲乙丙丁戊己甲")
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/四个|1\.1|几乎回不来/)
  })
  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
