import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { DATA_NUMBERS } from "./DataNum"
import { DataEngineerLab } from "./DataEngineerLab"
import { DATA, honest, over, runOf } from "./data-core"

describe("pretraining/data", () => {
  it("has all eight combinations with three seeds each", () => {
    expect(DATA.runs.length).toBe(8)
    expect(DATA.runs.every((r) => r.seeds.length === 3)).toBe(true)
  })

  it("the text's claims hold in every seed", () => {
    const run = (dedup: boolean, filter: boolean, decon: boolean) => runOf({ dedup, filter, decon })
    // dedup is the single rule that lowers the loss on new couplets the most
    const [none, d, f, c] = [run(false, false, false), run(true, false, false), run(false, true, false), run(false, false, true)]
    expect(over(d, "held").hi).toBeLessThan(Math.min(over(none, "held").lo, over(f, "held").lo, over(c, "held").lo))
    expect(over(none, "examHit").lo).toBeGreaterThan(over(none, "heldHit").hi + 0.3)
    expect(honest(d)).toBe(true)
    expect(honest(c)).toBe(true)
    expect(honest(none)).toBe(false)
    expect(DATA_NUMBERS.heldDedup).toBe("3.98")
  })

  it("switching rules on and off never shows NaN", () => {
    const { container, getAllByRole } = render(<DataEngineerLab />)
    const toggles = getAllByRole("button").filter((b) => /：(开|关)$/.test(b.textContent ?? ""))
    expect(toggles.length).toBe(3)
    for (const t of [...toggles, ...toggles]) {
      fireEvent.click(t)
      expect(container.textContent).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
