import { describe, expect, it } from "vitest"
import { QUESTIONS, REQUESTS, STYLES } from "@/widgets/post-training/character-cases"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of post-training/character", () => {
  it("does not show the lab's system prompts or requests", () => {
    for (const s of STYLES) expect(text).not.toContain(s.prompt)
    for (const q of [...QUESTIONS, ...REQUESTS]) expect(text).not.toContain(q.text)
  })

  it("leaves the two places unnamed: what changes between them is the reader's bet", () => {
    for (const phrase of ["作业助手", "小学生", "进程", "请假"]) expect(text).not.toContain(phrase)
  })
})
