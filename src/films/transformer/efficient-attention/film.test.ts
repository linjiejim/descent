/** transformer/efficient-attention's film: the grids it draws are the experiment's, and no accuracy is given away. */
import { describe, expect, it } from "vitest"
import { cells, reach } from "@/widgets/transformer/efficient-attention-core"
import script from "./film.json"

const all = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("efficient-attention film", () => {
  it("doubling the length makes about four times the cells", () => {
    expect(cells("full", 6, 24) / cells("full", 6, 12)).toBeCloseTo(3.85, 1)
  })
  it("with window 6, three layers do not reach the far end of 24", () => {
    expect(reach(6, 3)).toBeLessThan(23)
  })
  it("says no accuracy", () => {
    expect(all).not.toMatch(/%|正确率/)
  })
})
