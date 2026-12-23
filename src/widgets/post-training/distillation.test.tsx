import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { unpackModel } from "../pretraining/train-gpt-pack.ts"
import { teacherAt, DistillGameLab } from "./DistillGameLab"
import { DistillCurvesLab, best, copied } from "./DistillCurvesLab"
import numbers from "./distillation-numbers.json"
import { copyRate, StudentTrainer, windowOf } from "./distillation-core.ts"

const packed = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/data/pretraining/train-gpt/model.json"), "utf8")).model
const chars = Array.from(packed.chars as string)

afterEach(cleanup)

describe("post-training/distillation", () => {
  it("the teacher's favourite among each round's options is one, and clearly so", () => {
    const teacher = unpackModel(packed)
    for (const r of numbers.rounds) {
      const t = teacherAt(teacher, chars, r.context, 8)
      const p = r.options.map((c) => t.of(c)).sort((a, b) => b - a)
      expect(t.rest).toBeGreaterThan(0)
      expect(t.of(r.answer)).toBeGreaterThan(0)
      expect(r.options).not.toContain(r.answer)
      expect(p[0]).toBeGreaterThan(p[1] * 5)
    }
  })

  it("the record: with the teacher the loss on unseen couplets is lower at every data size", () => {
    for (const n of [30, 100, 300]) expect(best(n, "soft")).toBeLessThan(best(n, "hard"))
    expect(copied(30, "soft")).toBe(0)
    expect(copyRate(["联句", null], new Set(["联句"]))).toBe(0.5)
    expect(copied(30, "hard")).toBeCloseTo((90 + 75 + 95) / 300, 8)
    expect(copied(30, "hard")).toBeGreaterThan(0.5)
  })

  it("a student learns from the teacher's distributions", () => {
    const teacher = unpackModel(packed)
    const w = windowOf((c) => chars.indexOf(c), "月下独吟落，风光故国新。")
    const s = new StudentTrainer({ nLayer: 1, nHead: 2, nEmbd: 8, blockSize: 24 }, chars.length, [w], teacher, 1)
    const first = s.trainStep()
    for (let i = 0; i < 20; i++) s.trainStep()
    expect(s.trainStep()).toBeLessThan(first)
  })

  it("the labs render with no NaN", () => {
    const a = render(<DistillGameLab />)
    const b = render(<DistillCurvesLab />)
    for (const name of ["300 联", "100 联", "30 联"]) fireEvent.click(screen.getByRole("button", { name }))
    expect(a.container.textContent + b.container.textContent!).not.toMatch(/NaN|undefined/)
  })
})
