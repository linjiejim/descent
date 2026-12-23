import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/diffusion/GenerativeGuessLab"
import { SEEN, FRESH } from "@/widgets/diffusion/generative-core"
import { TEXT_NUMBERS } from "@/widgets/diffusion/GenerativeNum"
import { DEMO } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("生成是什么 film", () => {
  it("describes the experiment as the page does", () => {
    expect(DEMO.seen).toHaveLength(SEEN)
    expect(DEMO.fresh).toHaveLength(FRESH)
    expect(LAB_TITLE).toBe("你来猜下一批点落在哪")
    expect(all).toContain(`${SEEN} 个点`)
    expect(all).toContain(`${FRESH} 个新点`)
  })

  it("keeps the answer to the prediction off the soundtrack", () => {
    expect(all).not.toContain(TEXT_NUMBERS.memoCaught)
    expect(all).not.toContain("四分之三")
  })
})
