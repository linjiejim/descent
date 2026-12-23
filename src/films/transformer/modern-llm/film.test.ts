/** transformer/modern-llm's film: it explains the parts and gives away no measured result. */
import { describe, expect, it } from "vitest"
import { RUNS } from "@/widgets/transformer/modern-llm-data"
import script from "./film.json"

const all = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("modern-llm film", () => {
  it("three seeds, as said", () => {
    expect(Object.keys(RUNS.combos.base.val)).toHaveLength(3)
    expect(all).toContain("3 个随机种子")
  })
  it("no loss figure", () => {
    expect(all).not.toMatch(/损失.{0,6}(更低|更高|降|升)/)
  })
})
