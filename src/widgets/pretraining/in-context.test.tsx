import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { InContextLab } from "./InContextLab"
import { inContextNumbers } from "./InContextNum"
import { compare, curve, idealProbs, loadModel, makeRound, modelProbs, prompt, snapshot } from "./in-context-core"

describe("pretraining/in-context", () => {
  const model = loadModel()
  const before = snapshot(model)
  const points = curve(model)

  it("reads the code off the examples, close to the ideal reader, and better on unseen keys with more examples", () => {
    expect(points[0].model).toBeLessThan(0.3)
    expect(points[9].model).toBeGreaterThan(0.85)
    expect(points[9].unseenModel).toBeGreaterThan(points[1].unseenModel + 0.25)
    expect(inContextNumbers().nine).toBe("92%")
  })

  it("changes no weight while being used", () => {
    modelProbs(model, prompt(makeRound(3).examples, 2))
    expect(compare(model, before)).toEqual({ total: model.numParams(), changed: 0 })
  })

  it("the ideal reader eliminates used values", () => {
    expect(idealProbs([{ key: 0, value: 2 }], 1).filter((p) => p > 0).length).toBe(5)
  })

  it("every button shows numbers", () => {
    const { container, getAllByRole } = render(<InContextLab />)
    for (let i = 0; i < 30; i++) {
      const buttons = getAllByRole("button").filter((b) => !(b as HTMLButtonElement).disabled)
      fireEvent.click(buttons[(i * 7) % buttons.length])
      expect(container.textContent).not.toMatch(/NaN|undefined/)
    }
    cleanup()
  })
})
