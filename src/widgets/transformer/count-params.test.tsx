/** transformer/count-params: the formula is the engine's, the numbers the text says, and every control's ends. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GPT, countParams, rng } from "@/engine"
import { CountParamsLab } from "./CountParamsLab"
import { BUDGET, GPT2_SMALL, blockParams, flops, parts } from "./count-params-core"

afterEach(cleanup)

describe("count-params", () => {
  it("the formula equals the engine's count, built model included", () => {
    for (const s of [GPT2_SMALL, { vocab: 3590, context: 32, layers: 2, width: 64, heads: 4 }, { vocab: 100, context: 8, layers: 3, width: 32, heads: 2 }])
      expect(parts(s).total).toBe(countParams({ vocabSize: s.vocab, blockSize: s.context, nLayer: s.layers, nHead: s.heads, nEmbd: s.width }))
    for (const nHead of [1, 2, 8]) expect(new GPT({ vocabSize: 100, blockSize: 8, nLayer: 2, nHead, nEmbd: 32 }, rng(1)).numParams()).toBe(parts({ vocab: 100, context: 8, layers: 2, width: 32, heads: nHead }).total)
  })

  it("GPT-2 small: the numbers the page and film say", () => {
    const p = parts(GPT2_SMALL)
    expect([p.token, p.position, p.total]).toEqual([38_597_376, 786_432, 124_439_808])
    expect((p.attention + p.mlp + (p.norm - 2 * 768)) / 12).toBe(7_087_872)
    expect(p.mlp / blockParams(GPT2_SMALL)).toBeCloseTo(0.666, 2)
    expect(flops(GPT2_SMALL).blocks).toBe(169_869_312)
  })

  it("the budget goal can be reached", () => {
    const hit = [4, 6, 8, 12].flatMap((layers) => [256, 384, 512].map((width) => parts({ vocab: BUDGET.vocab, context: BUDGET.context, layers, width, heads: 4 }).total))
    expect(hit.some((n) => n >= BUDGET.min && n <= BUDGET.max)).toBe(true)
  })

  it("no NaN at either end of any control; the GPT-2 button", () => {
    const { container } = render(<CountParamsLab />)
    for (const slider of screen.getAllByRole("slider"))
      for (const key of ["Home", "End"]) {
        fireEvent.keyDown(slider, { key })
        fireEvent.change(slider, { target: { value: key === "Home" ? "0" : (slider.getAttribute("max") ?? slider.getAttribute("aria-valuemax")) } })
        expect(container.textContent).not.toMatch(/NaN|undefined|Infinity/)
      }
    fireEvent.click(screen.getByRole("button", { name: "直接看 GPT-2 小号" }))
    expect(container.textContent).toContain("124,439,808")
  })
})
