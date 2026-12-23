/** frontier/embodied's film gives no count and does not say what fixes a shifted camera (the reader bets on it). */
import { describe, expect, it } from "vitest"
import { BINS } from "@/widgets/frontier/embodied-core"
import script from "./film.json"

const all = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("embodied film", () => {
  it("cuts actions the way the experiment can", () => {
    expect(BINS).toContain(256)
    expect(all).toContain("256 格")
  })
  it("does not give the answer away", () => {
    expect(all).not.toMatch(/抵消|连手|看手/)
  })
})
