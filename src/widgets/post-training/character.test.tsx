import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { PLACES, QUESTIONS, REQUESTS, STYLES } from "./character-cases.ts"
import { DIFFER, TRIALS, edgeReplies, styleReply } from "./character-runs.ts"
import { CharacterGuessLab, roundOf } from "./CharacterGuessLab"
import { CharacterPlacesLab } from "./CharacterPlacesLab"

afterEach(cleanup)

describe("post-training/character", () => {
  it("the record has every cell, none cut off", () => {
    expect(TRIALS).toHaveLength(QUESTIONS.length * STYLES.length + REQUESTS.length * PLACES.length * 2)
    expect(TRIALS.every((t) => t.stop === "stop")).toBe(true)
    for (const q of QUESTIONS) for (const s of STYLES) expect(styleReply(q.id, s.id).reply).toBeTruthy()
    for (const q of REQUESTS) for (const p of PLACES) expect(edgeReplies(q.id, p.id)).toHaveLength(2)
    expect(DIFFER).toBe(2)
  })

  it("each round uses every system prompt twice, in a different order", () => {
    for (const n of [0, 1, 2]) for (const s of STYLES) expect(roundOf(n).filter((x) => x === s.id)).toHaveLength(2)
    expect(roundOf(0)).not.toEqual(roundOf(1))
  })

  it("guessing: six answers, then the truth; another round", () => {
    const view = render(<CharacterGuessLab />)
    expect(view.container.textContent).not.toContain("实际是")
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole("button", { name: "要简短" }))
    expect(view.container.textContent).toContain("2 / 6")
    fireEvent.click(screen.getByRole("button", { name: "再来一局" }))
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(view.container.textContent).not.toMatch(/NaN|undefined/)
  })

  it("places: replies stay hidden until played", () => {
    const view = render(<CharacterPlacesLab />)
    expect(view.container.textContent).not.toContain("照做")
    for (const r of REQUESTS) {
      fireEvent.click(screen.getByRole("button", { name: r.label }))
      fireEvent.click(screen.getByRole("button", { name: "放记录" }))
      if (r.id === "kill") expect(view.container.textContent).toContain("可能误杀客户端")
      if (r.id === "weather") expect(view.container.textContent).toContain("缺少窗外的实时信息")
    }
    expect(view.container.textContent).toContain("6 / 6")
    expect(view.container.textContent).not.toMatch(/NaN|undefined/)
  })
})
