/** The 提示 film draws an example of its own and gives away no score. */
import { describe, expect, it } from "vitest"
import { judge } from "@/widgets/context/prompting-core"
import { SWITCHES } from "@/widgets/context/prompting-shop"
import { LAB_MESSAGES, MESSAGE, OBJECT, film } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => l.text).join("")

describe("提示怎么起作用 film", () => {
  it("uses the recorded role and a JSON example the lesson can read", () => {
    expect(all).toContain(SWITCHES[0].text)
    expect(judge(OBJECT.join("\n"), { order_id: "DD-40001", category: "质量", action: "换货" }).ok).toBe(true)
  })
  it("does not demonstrate on one of the lab's messages", () => {
    expect(LAB_MESSAGES).not.toContain(MESSAGE)
  })
  it("does not tell what the role switch does to the score", () => {
    expect(all).not.toMatch(/没有提高|零条|不管用/)
  })
  it("has its poster inside", () => {
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
