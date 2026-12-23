/** multimodal/vit's film quotes the sizes the experiment uses. */
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { film } from "./Film"
import { describe, expect, it } from "vitest"
import { PICTURES, patchSize, tokenCount } from "@/widgets/multimodal/vit-model"
import { SIDE } from "@/widgets/multimodal/shapes-set"
import script from "./film.json"

const text = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("图像变成 token film", () => {
  it("switches the grid label and patch size together", () => {
    const b = film.timing.beats
    const frame = (t: number) => renderToStaticMarkup(createElement(film.Stage, { t, b, still: false }))
    expect(frame(b.eight + 1)).toMatch(/192 个数.*边长 8.*9 块/)
    expect(frame(b.forty + 1)).toMatch(/边长 4.*36 块.*48 个数/)
  })

  it("24 pixels a side, 36 patches of 48 numbers at 4", () => {
    expect(SIDE).toBe(24)
    expect(tokenCount(4)).toBe(36)
    expect([tokenCount(8), patchSize(8), patchSize(4)]).toEqual([9, 192, 48])
    expect(text).toMatch(/9 块.*换回边长 4.*36 块.*48 个数/)
    expect(text).toContain("36 块")
    expect(text).toContain("48 个数")
    expect(PICTURES.length).toBeGreaterThan(0)
  })
})
