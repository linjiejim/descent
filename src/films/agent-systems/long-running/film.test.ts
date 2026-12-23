/** The 长时间自主 film names the lab as the page does and gives away no recorded result. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent-systems/LongRunningLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("长时间自主 film", () => {
  it("does not give the lab away", () => {
    expect(all).not.toMatch(/联名|改价|从头|第 ?8|八步/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("哪一步开始跑偏")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
