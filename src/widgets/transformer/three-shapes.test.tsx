/** transformer/three-shapes: the record matches what the page and film say; the game works with every button. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { ThreeShapesBlindLab } from "./ThreeShapesBlindLab"
import { KINDS, KIND_NAME, RUNS, grid, order, text, weights } from "./three-shapes-data"

afterEach(cleanup)

const count = (g: boolean[][]) => g.flat().filter(Boolean).length

describe("three shapes", () => {
  it("visible cells: full square, triangle, encoder-decoder blocks", () => {
    expect(KINDS.map((k) => count(grid(k)))).toEqual([36, 78, 36 + 36 + 21])
  })

  it("all three models write the reversal; sizes are as the page says", () => {
    expect(KINDS.map((k) => RUNS.models[k].params)).toEqual([26570, 26570, 30922])
    for (const k of KINDS) expect(RUNS.models[k].accuracy).toBe(1)
    for (const c of RUNS.cases) for (const k of KINDS) expect(text(c.outputs[k])).toBe(Array.from(text(c.input)).reverse().join(""))
  })

  it("trained weights are zero where the structure forbids reading, and rows add up", () => {
    for (const k of KINDS) {
      const g = grid(k)
      weights(0, k).forEach((row, r) => {
        row.forEach((v, c) => !g[r][c] && expect(v).toBe(0))
        const sum = row.reduce((a, b) => a + b, 0)
        expect(sum).toBeCloseTo(k === "both" && r >= RUNS.n ? 2 : 1, 1)
      })
    }
  })

  it("a round: guess, reveal, next", () => {
    const { container } = render(<ThreeShapesBlindLab />)
    const kinds = order(0)
    kinds.forEach((k, i) => fireEvent.click(container.querySelectorAll(`[data-card="${i}"] button`)[KINDS.indexOf(k)]))
    fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
    expect(container.textContent).toContain("认对 3 个")
    fireEvent.click(screen.getByRole("button", { name: "下一局" }))
    for (let i = 0; i < 6; i++) {
      fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
      expect(container.textContent).toContain(KIND_NAME.both)
      expect(container.innerHTML).not.toContain("NaN")
      fireEvent.click(screen.getByRole("button", { name: "下一局" }))
    }
  })
})
