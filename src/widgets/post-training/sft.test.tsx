import { cleanup, fireEvent, render } from "@testing-library/react"
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { unpackModel } from "../pretraining/train-gpt-pack.ts"
import { A, END, GOAL_FOLLOW, Q, SEQ, SftTrainer, follows, judge, makeBatch, makeTask, sequence, startModel } from "./sft-core.ts"
import { rng } from "../../engine/rng.ts"
import { SftLab } from "./SftLab"
import numbers from "./sft-numbers.json"
import type { SftRun } from "./sft-store.ts"

const read = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/data", f), "utf8")
const base = JSON.parse(read("pretraining/train-gpt/model.json")).model
const task = makeTask(base.chars, read("pretraining/train-gpt/couplets.txt"))
const run = JSON.parse(read("post-training/sft/run.json")) as SftRun
const saved = JSON.parse(read("post-training/sft/model.json"))

afterEach(cleanup)

describe("post-training/sft", () => {
  it("the template is 16 tokens and the loss counts the answer only", () => {
    const line = task.lines[0]
    const s = sequence(task, line)
    expect(s).toHaveLength(SEQ)
    expect([task.chars[s[0]], task.chars[s[2]], task.chars[s.at(-1)!]]).toEqual([Q, A, END])
    const { rows, y } = makeBatch(task, [line], 1, rng(1))
    expect(rows).toHaveLength(13)
    expect(y[0]).toBe(s[3])
  })

  it("the program's verdict", () => {
    expect(follows("月", "月下独吟落，风光故国新。")).toBe(true)
    expect(follows("山", "月下独吟落，风光故国新。")).toBe(false)
    expect(follows("月", "月下，风。")).toBe(false)
  })

  it("the quoted numbers are those of the recorded runs, and the kept model reproduces them", () => {
    for (const r of run.runs) {
      const end = r.looks.at(-1)!.judged
      const q = numbers.bySize[String(r.nData) as "16"]
      expect([end.follow, end.copied, r.unseen.follow]).toEqual([q.follow, q.copied, q.unseen])
    }
    expect(run.runs.at(-1)!.looks[0].judged.follow).toBe(numbers.baseFollow)
    expect(judge(task, unpackModel(saved.model)).follow).toBeGreaterThanOrEqual(GOAL_FOLLOW)
    expect(numbers.bySize["100"].copied).toBeGreaterThan(0.5)
    expect(numbers.bySize["913"].copied).toBeLessThan(0.05)
    expect(numbers.pairs).toBe(task.lines.length)
  })

  it("training moves the loss down", () => {
    const t = new SftTrainer(task, startModel(base, task), 913)
    const first = t.trainStep()
    for (let i = 0; i < 20; i++) t.trainStep()
    expect(t.trainStep()).toBeLessThan(first)
  })

  it("the lab renders with no NaN, whatever is picked", () => {
    const view = render(<SftLab />)
    for (const b of view.container.querySelectorAll("button")) if (!b.disabled) fireEvent.click(b)
    expect(view.container.textContent).not.toMatch(/NaN|undefined/)
  })
})
