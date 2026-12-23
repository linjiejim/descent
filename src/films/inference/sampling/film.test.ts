/** What the 采样 film shows and says, against the model (sampling-numbers.json, which the widget test recomputes). */
import { describe, expect, it } from "vitest"
import data from "@/widgets/inference/sampling-numbers.json"
import { LAB_TITLE as LAB1 } from "@/widgets/inference/SamplingHandLab"
import { LAB_TITLE as LAB2 } from "@/widgets/inference/SamplingKnobLab"
import { TEXT_NUMBERS } from "@/widgets/inference/SamplingNum"
import { FILM_NUMBERS, TOPP, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return "caption" in l && l.caption ? l.caption : l.text
}

describe("采样 film", () => {
  it("says the numbers the model gives", () => {
    expect(line("table")).toContain(`${FILM_NUMBERS.vocab} 个字`)
    expect(line("spring")).toContain(`「${FILM_NUMBERS.top}」`)
    expect(line("spring")).toContain(FILM_NUMBERS.plain)
    expect(line("low")).toContain(FILM_NUMBERS.cold)
    expect(line("high")).toContain(FILM_NUMBERS.hot)
  })

  it("its top-p example keeps what it draws", () => {
    let s = 0
    for (let i = 0; i < FILM_NUMBERS.topPKept; i++) s += data.plain[i][1] as number
    expect(s).toBeGreaterThanOrEqual(TOPP)
    expect(s - (data.plain[FILM_NUMBERS.topPKept - 1][1] as number)).toBeLessThan(TOPP)
    expect(data.cold[0][1] as number).toBeGreaterThanOrEqual(0.5)
  })

  it("names the experiments as the page does and keeps the prediction off the soundtrack", () => {
    expect(LAB1).toBe("你来当采样器")
    expect(LAB2).toBe("三个旋钮，写五十首")
    const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")
    expect(all).not.toContain(`${TEXT_NUMBERS.twoShaped} 首合`)
    expect(all).not.toMatch(/几乎没有一首|都不合格式/)
  })

  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
