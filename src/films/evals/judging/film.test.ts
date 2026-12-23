/** evals/judging's film names the experiments as the page does and shows nothing of the recording. */
import { describe, expect, it } from "vitest"
import { BLIND_TITLE } from "@/widgets/evals/JudgeBlindLab"
import { RECORD_TITLE } from "@/widgets/evals/JudgeRecordLab"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("评生成质量 film", () => {
  it("names the experiments", () => {
    expect(all).toContain(BLIND_TITLE)
    expect(all).toContain(RECORD_TITLE)
  })
  it("keeps the two predictions' answers off", () => {
    expect(all).not.toMatch(/排在前面|十二对.*六|同一个模型/)
  })
})
