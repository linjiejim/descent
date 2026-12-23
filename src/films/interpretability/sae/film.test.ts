import { describe, expect, it } from "vitest"
import sae from "../../../../public/data/interpretability/sae/sae.json"
import { FILM_FEATURE, ROUNDS } from "@/widgets/interpretability/sae-core"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

describe("稀疏自编码器 film", () => {
  it("says the measured numbers and gives no round or prediction away", () => {
    expect(String(Math.round(sae.heldOut.active))).toBe(FILM_NUMBERS.active)
    expect(`${Math.round(sae.heldOut.unexplained * 100)}%`).toBe(FILM_NUMBERS.lost)
    expect(sae.features).toBe(FILM_NUMBERS.features)
    expect(ROUNDS.map((r) => r.f)).not.toContain(FILM_FEATURE)
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/种子|两成/)
  })
  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
