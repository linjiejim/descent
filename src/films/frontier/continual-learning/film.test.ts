/** frontier/continual-learning's film gives away neither how much is forgotten nor how much replay brings back. */
import { describe, expect, it } from "vitest"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("continual-learning film", () => {
  it("states no result of the experiment", () => {
    expect(all).not.toMatch(/%|[一二三四五六七八九]成|回不到/)
  })
})
