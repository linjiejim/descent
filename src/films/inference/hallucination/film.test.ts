/** The 幻觉 film: it names the experiment as the page does and gives away neither the books nor the prediction. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/inference/HallucinationBlindLab"
import { BOOKS } from "@/widgets/inference/hallucination-core"
import { film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("幻觉 film", () => {
  it("does not spoil the blind round or the prediction", () => {
    for (const b of BOOKS) expect(all).not.toContain(b.title)
    expect(all).not.toMatch(/不确定就|改口|不要编造/)
  })
  it("names the experiment's round", () => {
    expect(LAB_TITLE).toBe("哪几本是编出来的")
  })
  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
