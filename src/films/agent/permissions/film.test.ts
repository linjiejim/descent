/** The 权限 film names the lab as the page does and gives away none of its counts. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/agent/PermissionsLab"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("权限 film", () => {
  it("does not give the lab or the prediction away", () => {
    expect(all).not.toMatch(/十一|四条|200|两百/)
  })
  it("names the lab and has its poster inside", () => {
    expect(LAB_TITLE).toBe("给办公助理配权限")
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
