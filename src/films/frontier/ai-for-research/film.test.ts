import { describe, expect, it } from "vitest"
import script from "./film.json"
import { CASES, STAGES } from "@/widgets/frontier/ai-for-research-cases"

describe("frontier/ai-for-research film", () => {
  const all = script.lines.map((l) => l.text).join("")
  it("names as many steps and cards as the page shows", () => {
    expect(STAGES.length).toBe(5)
    expect(CASES.length).toBe(5)
    expect(all).toContain("拆成五步")
    expect(all).toContain("五张卡")
  })
  it("leaves the cases for the reader", () => {
    for (const name of ["FunSearch", "AlphaProof", "Virtual Lab", "A-Lab", "AI Scientist"]) expect(all).not.toContain(name)
  })
})
