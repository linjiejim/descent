import { describe, expect, it } from "vitest"
import script from "./film.json"
import { CARDS, LENSES } from "@/widgets/frontier/agi-asi-cards"

describe("frontier/agi-asi film", () => {
  const all = script.lines.map((l) => l.text).join("")
  it("names as many texts and yardsticks as the page shows", () => {
    expect(CARDS.length).toBe(6)
    expect(LENSES.length).toBe(3)
    expect(all).toContain("六段话")
    expect(all).toContain("三把")
  })
  it("leaves the sources for the reader", () => {
    for (const name of ["Nilsson", "OpenAI", "METR", "Bostrom", "Hendrycks", "Morris", "章程"]) expect(all).not.toContain(name)
  })
})
