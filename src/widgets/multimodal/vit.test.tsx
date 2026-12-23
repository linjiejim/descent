/** multimodal/vit: the numbers the page and film quote, computed by the page's own forward pass. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { VitLab } from "./VitLab"
import { PATCHES, PICTURES, RECORDS, answer, record, tokenCount, truthQuarters } from "./vit-model"
import { SIDE, TEST_FROM, specAt } from "./shapes-set"

afterEach(cleanup)

describe("vit", () => {
  it("token counts", () => {
    expect(PATCHES.map(tokenCount)).toEqual([36, 16, 9, 4])
    expect(SIDE).toBe(24)
  })

  it("the recorded scores", () => {
    expect(RECORDS).toHaveLength(8)
    expect(record(4, true).test[3]).toBe(0.999)
    expect(record(4, false).test[3]).toBe(0.285)
    expect(record(8, false).test[3]).toBe(0.999)
    expect(record(4, false).test[1]).toBeGreaterThan(0.99)
    expect(record(4, true).shuffled[1]).toBeLessThan(0.6)
  })

  it("the browser's forward pass scores what the training script measured", () => {
    const n = 200
    for (const pos of [true, false]) {
      let right = 0
      for (let i = 0; i < n; i++) {
        const s = specAt(TEST_FROM + i)
        const said = answer(s, 4, pos, 0).quarters.map((p) => p > 0.5)
        if (said.every((v, q) => v === truthQuarters(s, 4, 0)[q])) right++
      }
      expect(Math.abs(right / n - record(4, pos).test[3])).toBeLessThan(0.08)
    }
  })

  it("without position vectors a shuffle changes no number", () => {
    for (const p of PATCHES)
      for (const s of PICTURES.slice(0, 4)) {
        const a = answer(s, p, false, 0)
        const b = answer(s, p, false, 3)
        b.quarters.forEach((v, i) => expect(v).toBeCloseTo(a.quarters[i], 6))
        b.shape.p.forEach((v, i) => expect(v).toBeCloseTo(a.shape.p[i], 6))
      }
  })

  it("distinguishes changed picks, changed probabilities and unchanged outputs", () => {
    render(<VitLab />)
    fireEvent.click(screen.getByRole("button", { name: "打乱小块" }))
    expect(screen.getByText(/至少有一个回答变了/)).toBeTruthy()
    fireEvent.change(screen.getByRole("slider"), { target: { value: "2" } })
    expect(screen.getByText(/四个回答都没变，但有些概率变了/)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "不带" }))
    expect(screen.getByText(/概率和回答都一样/)).toBeTruthy()
  })

  it("every control to both ends", () => {
    const { container } = render(<VitLab />)
    for (const v of ["0", "3"]) {
      fireEvent.change(screen.getByRole("slider"), { target: { value: v } })
      for (const name of ["带", "不带"]) {
        fireEvent.click(screen.getByRole("button", { name }))
        fireEvent.click(screen.getByRole("button", { name: "打乱小块" }))
        expect(container.innerHTML).not.toContain("NaN")
        fireEvent.click(screen.getByRole("button", { name: "还原顺序" }))
      }
    }
    for (let i = 0; i < PICTURES.length; i++) fireEvent.click(screen.getByRole("button", { name: "换一张图" }))
    expect(container.innerHTML).not.toContain("NaN")
  })
})
