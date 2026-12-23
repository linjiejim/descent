/** multimodal/vlm: the page's forward pass answers the way the training script measured, and the controls work. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { VlmStepThrough } from "./VlmStepThrough"
import { FILE, PICTURES, QUESTIONS, answer, look, read } from "./vlm-model"
import { COLORS, SHAPES, TEST_FROM, caption, countWord, specAt, type Spec } from "./shapes-set"

afterEach(cleanup)

const right = (s: Spec) => [countWord(s.count), COLORS[s.color], SHAPES[s.shape], caption(s)].map((a) => `${a}。`)

describe("vlm", () => {
  it("recorded scores", () => {
    expect(FILE.test).toEqual([1, 1, 1, 1])
    expect(FILE.held).toEqual([1, 1, 1, 1])
    expect(FILE.swapped).toEqual([0.223, 0.231, 0.33, 0.02])
    expect(FILE.params).toBe(43320)
  })

  it("the browser writes the right answers", () => {
    let ok = 0
    for (let i = 0; i < 40; i++) {
      const s = specAt(TEST_FROM + i)
      const seen = look(s)
      QUESTIONS.forEach((q, k) => answer(seen, q).text === right(s)[k] && ok++)
    }
    expect(ok).toBeGreaterThanOrEqual(158)
    for (const s of PICTURES) expect(answer(look(s), "是什么？").text).toBe(right(s)[3])
  })

  it("blank pixels give fixed answers, separate from the swapped-image scores", () => {
    const blank = look(null)
    expect(blank.pixels.every((v) => v === 0)).toBe(true)
    expect(QUESTIONS.map((q) => answer(blank, q).text)).toEqual(["一。", "红。", "方块。", "一个红色方块。"])
  })

  it("shapes", () => {
    const seen = look(PICTURES[0])
    expect([seen.patches.length, seen.patches[0].length, seen.features[0].length, seen.projected[0].length]).toEqual([16, 108, 32, 48])
    const { input } = read(seen, "几个？")
    expect(input).toHaveLength(19)
    expect(input[0][0]).not.toBeCloseTo(seen.projected[0][0], 4)
  })

  it("every step, question and the blank picture", () => {
    const { container } = render(<VlmStepThrough />)
    for (const q of QUESTIONS) {
      fireEvent.click(screen.getByRole("button", { name: q }))
      for (let i = 0; i < 7; i++) {
        const next = screen.getByRole("button", { name: /下一步/ })
        if (!(next as HTMLButtonElement).disabled) fireEvent.click(next)
      }
    }
    fireEvent.click(screen.getByRole("button", { name: "把图抹白" }))
    fireEvent.click(screen.getByRole("button", { name: "换一张图" }))
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
  })
})
