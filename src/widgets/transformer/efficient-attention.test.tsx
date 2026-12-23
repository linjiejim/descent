/** transformer/efficient-attention: the counts the page says, the trained runs it shows, and the copy task. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GPTTrainer } from "@/engine"
import { EfficientAttentionMaskLab } from "./EfficientAttentionMaskLab"
import { EfficientAttentionReachLab, REACH_RUNS, accuracy } from "./EfficientAttentionReachLab"
import { HELD_OUT, MAX_STEPS, PASS, cacheVectors, cells, copied, corpus, reach, setup, split } from "./efficient-attention-core"

afterEach(cleanup)

describe("efficient-attention", () => {
  it("cells, cache and reach as the text writes them", () => {
    for (const [n, w] of [[24, 6], [24, 24], [12, 5]]) expect(cells("window", w, n)).toBe((w * (w + 1)) / 2 + (n - w) * w)
    expect(cells("full", 6)).toBe(300)
    expect(cacheVectors("window", 6, 2)).toBeLessThan(cacheVectors("full", 6, 8) / 4)
    expect(reach(5, 3)).toBe(12)
    expect(reach(8, 2)).toBe(14)
  })

  it("the challenge can be reached: window 13, two heads of keys and values", () => {
    expect(reach(13, 2)).toBeGreaterThanOrEqual(23)
    expect(cacheVectors("window", 13, 2) / cacheVectors("full", 13, 8)).toBeLessThanOrEqual(0.25)
  })

  it("no path, no answer; window 24 one layer has a path", () => {
    for (const r of REACH_RUNS.runs) if (reach(r.window, r.layers) < 23) expect(r.accuracy).toBeLessThan(0.2)
    expect(accuracy(24, 1)).toBeGreaterThan(0.9)
    expect(accuracy(8, 2)).toBeLessThan(0.2)
  })

  it("held-out strings are never in the training text", () => {
    const text = corpus()
    for (const s of split().test) expect(text).not.toContain(`${s}=`)
    expect(split().test).toHaveLength(HELD_OUT)
  })

  it("seed 1 passes the line within the step limit", () => {
    const t = new GPTTrainer(setup(1))
    for (let i = 0; i < MAX_STEPS; i++) t.trainStep()
    const s = copied(t.model, t.tokenizer)
    expect(s.right / s.of).toBeGreaterThanOrEqual(PASS)
  }, 600000)

  it("controls at both ends", () => {
    const a = render(<EfficientAttentionMaskLab />)
    for (const name of ["滑动窗口", "稀疏：窗口加路标", "全看", "滑动窗口"]) {
      fireEvent.click(screen.getByRole("button", { name }))
      for (const slider of screen.getAllByRole("slider") as HTMLInputElement[])
        for (const v of [slider.min, slider.max]) {
          fireEvent.change(slider, { target: { value: v } })
          expect(a.container.innerHTML).not.toMatch(/NaN|undefined/)
        }
    }
    cleanup()
    const b = render(<EfficientAttentionReachLab />)
    for (const button of screen.getAllByRole("button")) {
      fireEvent.click(button)
      expect(b.container.innerHTML).not.toMatch(/NaN|undefined/)
    }
  })
})
