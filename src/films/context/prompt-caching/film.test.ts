/** The 提示缓存 film only draws the manual-first order and gives away no recorded count. */
import { describe, expect, it } from "vitest"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("提示缓存 film", () => {
  it("does not say what moving the time does", () => {
    expect(all).not.toMatch(/时间.{0,6}最前|零个|640|六百四/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
