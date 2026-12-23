import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { unpackModel } from "../pretraining/train-gpt-pack.ts"
import { countOf, measure, preferenceCounts, labelByRule, runDpo, type Pair } from "./preference-core.ts"
import numbers from "./preference-numbers.json"
import { PreferenceLab } from "./PreferenceLab"
import { follows, makeTask } from "./sft-core.ts"

const read = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/data", f), "utf8")
const task = makeTask(JSON.parse(read("pretraining/train-gpt/model.json")).model.chars, read("pretraining/train-gpt/couplets.txt"))
const packed = JSON.parse(read("post-training/sft/model.json")).model

afterEach(cleanup)

describe("post-training/preference", () => {
  it("every pair shown obeys the request and differs", () => {
    for (const set of numbers.sets as Pair[][]) {
      expect(set).toHaveLength(10)
      for (const p of set) {
        expect(follows(p.ch, p.a) && follows(p.ch, p.b)).toBe(true)
        expect(p.a).not.toBe(p.b)
      }
    }
  })

  it("the rule prefers more of the liked characters and leaves the first one out", () => {
    expect(countOf("scene", "月下山中客，风前雪里人。")).toBe(3)
    expect(labelByRule([{ ch: "月", a: "月下人心老，君家客子身。", b: "月下山中客，风前雪里人。" }], "scene")[0].w).toContain("雪")
  })

  it("counts only obedient answers and distinguishes winning from gaining", () => {
    const before = measure(task, unpackModel(packed))
    expect(before.follow).toBe(113 / 120)
    expect(before.scene).toBeCloseTo(204 / 113, 8)
    expect(preferenceCounts([{ before: -5, after: -1 }])).toEqual({ won: 0, increased: 1 })
    const ten = numbers.rule[0].sizes[0]
    expect(ten.runs.map((r) => r.won)).toEqual([10, 10, 10])
    expect(ten.runs.some((r) => r.liked > before.scene)).toBe(true)
  })

  it("DPO moves every chosen answer up against the other one", () => {
    const choices = labelByRule(numbers.sets[0] as Pair[], "scene")
    const r = runDpo(task, unpackModel(packed), choices)
    expect(r.margins.every((m) => m.after > m.before)).toBe(true)
    expect(r.before.follow).toBeCloseTo(numbers.before.follow)
  })

  it("the record: ten pairs move the new answers, all pairs move them more, and obedience pays for it", () => {
    for (const r of numbers.rule) {
      const before = numbers.before[r.taste as "scene"]
      const mean = (k: number) => r.sizes[k].runs.reduce((a, x) => a + x.liked, 0) / r.sizes[k].runs.length
      // what the prediction says: both sizes move the new answers, more pairs move them more
      for (const s of r.sizes) expect(s.runs.every((x) => x.liked > before)).toBe(true)
      expect(mean(1)).toBeGreaterThan(mean(0))
    }
    expect(numbers.rule.flatMap((r) => r.sizes.flatMap((s) => s.runs)).every((x) => x.follow < numbers.before.follow)).toBe(true)
  })

  it("the lab: pick, let a rule pick, change the set", () => {
    const view = render(<PreferenceLab />)
    fireEvent.click(screen.getByRole("button", { name: "按「爱写人」替我选" }))
    expect(view.container.textContent).toContain("10 / 10")
    fireEvent.click(screen.getByRole("button", { name: "换一组题" }))
    expect(view.container.textContent).toContain("0 / 10")
    expect(view.container.textContent).not.toMatch(/NaN|undefined/)
  })
})
