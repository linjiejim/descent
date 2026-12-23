import { describe, expect, it } from "vitest"
import { PROBLEMS } from "@/widgets/post-training/reasoning-problems"
import { SUM } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/reasoning", () => {
  it("works its own sum correctly, none of the lab's questions", () => {
    expect(String(SUM.a * SUM.b)).toBe(SUM.total)
    expect(SUM.first).toBe(`${SUM.a}×20=${SUM.a * 20}`)
    expect(SUM.second).toBe(`${SUM.a}×4=${SUM.a * 4}`)
    expect(PROBLEMS.map((p) => p.answer)).not.toContain(SUM.total)
  })

  it("reports adjusted faithfulness scores, not mention rates", () => {
    const rates = script.lines.find((line) => line.id === "rates")!
    expect(rates.caption).toMatch(/只提到提示不算.*校正随机改答案.*忠实度得分.*25%.*39%/)
  })

  it("does not give away the recorded counts", () => {
    for (const phrase of ["四分之一", "二十四次", "全对", "第八步", "换盒子"]) expect(text).not.toContain(phrase)
  })
})
