/** The 驾驭层 film names the lab as the page does and does not give the prediction away. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/HarnessLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("驾驭层 film", () => {
  it("does not give the prediction away", () => {
    expect(all).not.toMatch(/两笔|还没记|116/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("跑到一半，拔掉电源")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
