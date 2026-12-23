/** multimodal/clip: the numbers quoted, and the page's forward pass against the training script's scores. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { ClipLab } from "./ClipLab"
import { BATCHES, cosine, imageVector, matrix, model, round, textVector } from "./clip-model"
import { COLORS, SHAPES, TEST_FROM, caption, specAt } from "./shapes-set"

afterEach(cleanup)

const ALL = COLORS.flatMap((_, color) => SHAPES.flatMap((_, shape) => [0, 1, 2, 3].map((count) => caption({ color, shape, count }))))

describe("clip", () => {
  it("recorded scores by training batch size", () => {
    expect(BATCHES).toEqual([2, 8, 32])
    expect(BATCHES.map((b) => model(b).test)).toEqual([0.531, 0.975, 1])
    expect(model(2).seeds).toEqual([0.531, 0.394, 0.411])
    for (const s of model(8).seeds) expect(s).toBeGreaterThan(0.97)
    expect(model(32).held).toBe(1)
  })

  it("the browser ranks the right caption first as often as recorded", () => {
    for (const b of [2, 32]) {
      const texts = ALL.map((t) => textVector(t, b))
      let right = 0
      const n = 100
      for (let i = 0; i < n; i++) {
        const s = specAt(TEST_FROM + i)
        const v = imageVector(s, b)
        const sims = texts.map((t) => cosine(v, t))
        if (ALL[sims.indexOf(Math.max(...sims))] === caption(s)) right++
      }
      expect(Math.abs(right / n - model(b).test)).toBeLessThan(0.12)
    }
  })

  it("averages image-to-text and text-to-image loss with shuffled columns", () => {
    const { pictures, captions } = round(3)
    const m = matrix(pictures, captions, 8)
    // Independently measured on the same 8-bit inputs, unequal in the two directions.
    expect(m.loss).toBeCloseTo((0.17604834 + 0.07150594) / 2, 6)
    expect(m.loss.toFixed(2)).toBe("0.12")
    expect(matrix(pictures, pictures.map(caption), 8).loss).toBeCloseTo(m.loss, 10)
  })

  it("a round has six different pictures and captions, and the big-batch model matches them", () => {
    let right = 0
    for (let n = 0; n < 10; n++) {
      const r = round(n)
      expect(new Set(r.captions).size).toBe(6)
      const keys = ["color", "shape", "count"] as const
      expect(r.pictures.some((base) => r.pictures.every((s) => keys.filter((k) => s[k] !== base[k]).length <= 1))).toBe(true)
      matrix(r.pictures, r.captions, 32).pick.forEach((p, i) => p === r.captions.indexOf(caption(r.pictures[i])) && right++)
    }
    expect(right).toBeGreaterThanOrEqual(58)
  })

  it("play a round, then every model", () => {
    const { container } = render(<ClipLab />)
    for (let i = 0; i < 6; i++) fireEvent.click(container.querySelectorAll(`[data-card="${i}"] button`)[0])
    fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
    for (const b of BATCHES) {
      fireEvent.click(screen.getByRole("button", { name: `${b} 对` }))
      expect(container.querySelector("[data-matrix]")).toBeTruthy()
      expect(container.innerHTML).not.toContain("NaN")
    }
    fireEvent.click(screen.getByRole("button", { name: "换一局" }))
    expect(container.querySelector("[data-matrix]")).toBeNull()
  })
})
