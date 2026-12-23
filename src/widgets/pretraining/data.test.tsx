import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { DATA_NUMBERS } from "./DataNum"
import { DataEngineerLab } from "./DataEngineerLab"
import { DATA, HELD_GOAL, madeOf, noExam, over, runOf } from "./data-core"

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
    // dedup alone lowers the loss enough but leaves every exam couplet in once: it must not pass the challenge
    expect([over(d, "held").mean < HELD_GOAL, noExam(d)]).toEqual([true, false])
    expect(over(c, "held").mean).toBeGreaterThan(HELD_GOAL)
    for (const both of [run(true, false, true), run(true, true, true)]) expect([noExam(both), over(both, "held").mean < HELD_GOAL]).toEqual([true, true])
    // after dedup nothing is counted as a copy
    expect(madeOf(d)).toMatchObject({ clean: 3000, dup: 0, exam: 100 })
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
