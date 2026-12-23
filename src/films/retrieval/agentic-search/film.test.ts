/** The 让模型自己去查 film names the two tools and gives no recorded result away. */
import { describe, expect, it } from "vitest"
import { TOOL_NAMES, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("让模型自己去查 film", () => {
  it("names the tools the agent had", () => {
    expect(TOOL_NAMES).toEqual(["search", "open"])
  })
  it("does not give the prediction or the scores away", () => {
    expect(all).not.toMatch(/十倍|答对/)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
