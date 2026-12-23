/** transformer/modern-llm: the 16 combinations are all there, what the page says about them holds, every switch works. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { countParams } from "@/engine"
import { ModernLlmSwapLab } from "./ModernLlmSwapLab"
import { RUNS, SWAPS, keyOf, stats, type Swap } from "./modern-llm-data"

afterEach(cleanup)

const combos = Array.from({ length: 16 }, (_, bits) => keyOf(SWAPS.filter((_, i) => (bits >> i) & 1).map((s) => s.id)))

describe("modern-llm", () => {
  it("16 combinations, 3 seeds each", () => {
    expect(new Set(combos).size).toBe(16)
    for (const k of combos) expect(stats(k).vals).toHaveLength(3)
  })

  it("the original is the course's GPT at this size; a mixture multiplies MLP parameters, not the rest", () => {
    expect(stats("base").params).toBe(countParams({ vocabSize: RUNS.vocab, blockSize: 32, nLayer: 2, nHead: 4, nEmbd: 64 }))
    expect(stats("m").params).toBeGreaterThan(stats("base").params + 150_000)
    expect(Math.abs(stats("g").params - stats("base").params)).toBeLessThan(1000)
  })

  it("every switch, on and off", () => {
    const { container } = render(<ModernLlmSwapLab />)
    const ids: Swap[] = SWAPS.map((s) => s.id)
    for (let bits = 0; bits < 16; bits++) {
      for (const [i] of ids.entries()) {
        const b = screen.getByRole("button", { name: `换上 ${SWAPS[i].to}` })
        if ((b.getAttribute("aria-pressed") === "true") !== Boolean((bits >> i) & 1)) fireEvent.click(b)
      }
      expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    }
  })
})
