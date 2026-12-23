import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { LoraTrainer, addLowRank, trainable } from "./lora-core.ts"
import { Factors, deltaOf } from "./lora-view.tsx"
import { LoraLab } from "./LoraLab"
import numbers from "./lora-numbers.json"
import { makeTask, startModel } from "./sft-core.ts"

const read = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/data", f), "utf8")
const base = JSON.parse(read("pretraining/train-gpt/model.json")).model
const task = makeTask(base.chars, read("pretraining/train-gpt/couplets.txt"))
const mean = (rank: number) => numbers.rows.find((r) => r.rank === rank)!.runs.reduce((a, r) => a + r.follow, 0) / 3

afterEach(cleanup)

describe("post-training/lora", () => {
  it("counts what may change", () => {
    const m = startModel(base, task)
    expect(numbers.total).toBe(m.numParams())
    for (const r of numbers.rows) expect(trainable(m, r.rank)).toBe(r.trainable)
    expect(numbers.rows.map((r) => r.trainable)).toEqual([1120, 2144, 4192, 8288, 36032])
  })

  it("shows the product of the recorded factors as an approximation", () => {
    const { shown } = numbers.rows.find((r) => r.rank === 1)!
    if (!("B" in shown) || !shown.B || !shown.A) throw new Error("missing factors")
    const factors = { B: shown.B, A: shown.A }
    expect(deltaOf(factors, 1)[3]).toBeCloseTo(0.29813 * 0.01513, 8)
    const view = render(<Factors shown={factors} rank={1} />)
    fireEvent.change(screen.getByLabelText("ΔW 的第几列"), { target: { value: "4" } })
    expect(view.container.querySelector("[data-cell]")?.textContent).toContain("(0.29813)×(0.01513) ≈ 0.00451")
  })

  it("B·A is added to the frozen matrix", () => {
    const out = new Float32Array(4)
    addLowRank(out, [1, 0, 0, 1], [1, 2], [3, 4], 2, 2, 1)
    expect([...out]).toEqual([4, 4, 6, 9])
  })

  it("freezes everything but the two small matrices and the template rows", () => {
    const m = startModel(base, task)
    const wpe = Float32Array.from(m.wpe.data)
    const row0 = Float32Array.from(m.wte.data.subarray(0, 32))
    const t = new LoraTrainer(task, m, 2)
    for (let i = 0; i < 3; i++) t.trainStep()
    expect([...m.wpe.data]).toEqual([...wpe])
    expect([...m.wte.data.subarray(0, 32)]).toEqual([...row0])
  })

  it("the recorded sweep: more rank, more obedience, full training ahead", () => {
    const order = [1, 2, 4, 8, 0].map(mean)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(mean(1)).toBeLessThan(0.1)
  })

  it("the lab renders every choice and both ends of the sliders", () => {
    const view = render(<LoraLab />)
    for (const name of ["秩 1", "秩 2", "秩 4", "秩 8", "全量"]) {
      fireEvent.click(screen.getByRole("button", { name }))
      expect(view.container.querySelectorAll('input[type="range"]')).toHaveLength(name === "全量" ? 0 : 2)
      expect(view.container.querySelector("[data-cell]") !== null).toBe(name !== "全量")
      for (const s of view.container.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
        fireEvent.change(s, { target: { value: s.min } })
        fireEvent.change(s, { target: { value: s.max } })
      }
      expect(view.container.textContent).not.toMatch(/NaN|undefined/)
    }
  })
})
