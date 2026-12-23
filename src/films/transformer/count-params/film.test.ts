/** transformer/count-params's film: its numbers are the formula's. */
import { describe, expect, it } from "vitest"
import { GPT2_SMALL, count, parts } from "@/widgets/transformer/count-params-core"
import script from "./film.json"

const all = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("count-params film", () => {
  it("GPT-2 small", () => {
    const p = parts(GPT2_SMALL)
    for (const s of [String(GPT2_SMALL.vocab), String(GPT2_SMALL.width), count(p.total)]) expect(all).toContain(s)
    expect(Math.round(p.token / 1e5) * 10).toBe(3860)
    expect(Math.round((p.total - p.token - p.position - 1536) / 12 / 1e4)).toBe(709)
  })

  it("does not say what the head count does to the total", () => {
    expect(all).not.toMatch(/头数.{0,8}(不变|一样多)|不增加参数/)
  })
})
