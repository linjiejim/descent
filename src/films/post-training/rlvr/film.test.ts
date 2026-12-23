import { describe, expect, it } from "vitest"
import { RULES, RULE_IDS } from "@/widgets/post-training/rlvr-core"
import { TRIES } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/rlvr", () => {
  it("scores the hand-written tries correctly", () => {
    expect(TRIES.every((r) => r.ok === (r.text === "7"))).toBe(true)
  })

  it("announces as many rules as the lab has, and not what they train", () => {
    expect(RULE_IDS).toHaveLength(3)
    expect(text).toContain("三套规则")
    for (const phrase of ["1+1", "4+4", ...RULE_IDS.map((id) => RULES[id].label)]) expect(text).not.toContain(phrase)
  })
})
