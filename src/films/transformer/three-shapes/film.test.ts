/** transformer/three-shapes's film says what the record holds, and does not name which grid is which. */
import { describe, expect, it } from "vitest"
import { KINDS, RUNS } from "@/widgets/transformer/three-shapes-data"
import script from "./film.json"

const caption = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return ("caption" in l && l.caption ? l.caption : l.text) as string
}

describe("三种形态 film", () => {
  it("three models, six characters, all correct this time", () => {
    expect(KINDS).toHaveLength(3)
    expect(caption("recap")).toContain(`${RUNS.n} 个字`)
    for (const k of KINDS) expect(RUNS.models[k].accuracy).toBe(1)
  })
})
