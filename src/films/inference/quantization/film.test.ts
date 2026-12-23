/** The quantization film: its numbers come from the lab's functions, and it names the labs as the page does. */
import { describe, expect, it } from "vitest"
import { BLIND_TITLE } from "@/widgets/inference/QuantizationBlindLab"
import { ROUND_TITLE } from "@/widgets/inference/QuantizationRoundLab"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return "caption" in l && l.caption ? l.caption : l.text
}

describe("量化 film", () => {
  it("says the numbers it draws", () => {
    expect(line("many")).toContain(`${Math.round(FILM_NUMBERS.params / 1e4)} 万`)
    expect(line("bytes")).toContain(`${FILM_NUMBERS.mb.toFixed(1)} 兆字节`)
    expect(line("large")).toContain(`${FILM_NUMBERS.gb7e9} GB`)
    expect(line("eight")).toContain(String(FILM_NUMBERS.levels[0]))
    expect(line("four")).toContain(String(FILM_NUMBERS.levels[1]))
    expect(FILM_NUMBERS.levels[2]).toBe(3)
    expect([FILM_NUMBERS.code, Math.abs(FILM_NUMBERS.back - FILM_NUMBERS.w) <= FILM_NUMBERS.step / 2]).toEqual([74, true])
  })
  it("names the experiments as the page does, and has a poster inside the film", () => {
    expect([ROUND_TITLE, BLIND_TITLE]).toEqual(["把八个权重压成整数", "哪一份是压过的"])
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
