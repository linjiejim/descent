/** multimodal/vit's film quotes the sizes the experiment uses. */
import { describe, expect, it } from "vitest"
import { PICTURES, tokenCount } from "@/widgets/multimodal/vit-model"
import { SIDE } from "@/widgets/multimodal/shapes-set"
import script from "./film.json"

const text = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("图像变成 token film", () => {
  it("24 pixels a side, 36 patches of 48 numbers at 4", () => {
    expect(SIDE).toBe(24)
    expect(tokenCount(4)).toBe(36)
    expect(text).toContain("36 块")
    expect(text).toContain("48 个数")
    expect(PICTURES.length).toBeGreaterThan(0)
  })
})
