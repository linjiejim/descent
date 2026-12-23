import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { HELD_Q, RULES, RULE_IDS, SEEDS, TRAIN_Q, reward, solved, type Look } from "./rlvr-core.ts"
import numbers from "./rlvr-numbers.json"
import { RlvrLab } from "./RlvrLab"

afterEach(cleanup)
const runs = (id: (typeof RULE_IDS)[number]) => numbers.runs[id] as Look[][]

describe("post-training/rlvr", () => {
  it("the programs that judge", () => {
    expect(reward(RULES.truth, [3, 4], "1+1=2")).toBe(1)
    expect(reward(RULES.copy, [3, 4], "3+4=9")).toBe(1)
    expect(reward(RULES.both, [3, 4], "3+4=9")).toBe(0)
    expect(reward(RULES.truth, [3, 4], "7")).toBe(0)
    expect(solved([3, 4], "3+4=7")).toBe(true)
  })

  it("the 20 held questions are not among the 80 trained on", () => {
    expect(TRAIN_Q).toHaveLength(80)
    const seen = new Set(TRAIN_Q.map(String))
    expect(HELD_Q.filter((q) => seen.has(String(q)))).toHaveLength(0)
  })

  it("the record says what the page says, in every seed", () => {
    for (const id of RULE_IDS) expect(runs(id)).toHaveLength(SEEDS.length)
    for (const r of runs("truth")) {
      expect(r.at(-1)!.paid).toBeGreaterThan(0.99)
      expect(r.at(-1)!.solved).toBeLessThan(0.1)
    }
    for (const r of runs("copy")) {
      expect(r.at(-1)!.paid).toBeGreaterThan(0.99)
      expect(r.at(-1)!.solved).toBeLessThan(0.5)
    }
    for (const r of runs("both")) {
      expect(r.at(-1)!.solved).toBeGreaterThan(0.95)
      expect(r.at(-1)!.held).toBeGreaterThan(0.6)
    }
  })

  it("the lab: play the model, then open the record", () => {
    const view = render(<RlvrLab />)
    expect(view.container.textContent).not.toContain("最常见的回答")
    fireEvent.click(screen.getByRole("button", { name: "看模型按这套规则训练的记录" }))
    expect(view.container.textContent).toContain("最常见的回答")
    fireEvent.click(screen.getByRole("button", { name: "两样都查" }))
    expect(view.container.textContent).not.toContain("最常见的回答")
    for (const slider of screen.getAllByRole("slider")) {
      fireEvent.keyDown(slider, { key: "End" })
      fireEvent.keyDown(slider, { key: "Home" })
    }
    expect(view.container.textContent).not.toMatch(/NaN|undefined/)
  })
})
