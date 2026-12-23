import { describe, expect, it } from "vitest"
import script from "./film.json"
import { CASES } from "@/widgets/rl/rl-landmarks-cases"

describe("从下棋到大模型 film", () => {
  it("names as many cases as the page shows", () => {
    expect(CASES.length).toBe(5)
    expect(script.lines.map((l) => l.text).join("")).toContain("五个案例")
  })
})
