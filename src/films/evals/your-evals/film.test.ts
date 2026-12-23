/** evals/your-evals's film shows the experiment's made-up messages and none of the recorded replies or scores. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/evals/TriageLab"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("给自己的应用做评测 film", () => {
  it("its example message and label are the experiment's", () => {
    expect(FILM_NUMBERS.label).toBe("物流")
  })
  it("names the task and keeps the prediction's answer off", () => {
    expect(all).toContain("十条的评测")
    expect(LAB_TITLE).toContain("十条的评测")
    expect(all).not.toMatch(/同分|一样高|分不出两版/)
  })
})
