/** frontier/beyond-attention's film: its counts are the experiment's, and it gives no accuracy away. */
import { describe, expect, it } from "vitest"
import { kept } from "@/widgets/frontier/beyond-attention-core"
import script from "./film.json"

const all = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("beyond-attention film", () => {
  it("says the counts the experiment computes", () => {
    expect(all).toContain("2 亿多")
    expect(Math.floor(kept("soft", 1048576) / 1e8)).toBe(2)
    expect(Math.floor(kept("linear16", 65) / 1000)).toBe(2)
  })
  it("says no accuracy", () => {
    expect(all).not.toMatch(/%|[一二三四五六七八九]成/)
  })
})
