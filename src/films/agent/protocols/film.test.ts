/** The 协议 film names the lab as the page does and does not answer the prediction outright. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/ProtocolsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("协议 film", () => {
  it("does not answer the prediction", () => {
    expect(all).not.toMatch(/一字不差|模型这边|照旧/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("同一次查订单，三种接法")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
