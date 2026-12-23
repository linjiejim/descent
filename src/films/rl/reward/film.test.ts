import { describe, expect, it } from "vitest"
import script from "./film.json"
import { PULLS } from "@/widgets/rl/reward-core"

describe("没有标准答案怎么学 film", () => {
  it("names the number of pulls the experiment gives", () => {
    const text = script.lines.map((l) => ("caption" in l ? l.caption : l.text)).join("")
    expect(text).toContain(`${PULLS} 次`)
  })
})
