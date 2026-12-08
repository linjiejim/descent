/**
 * generalize/train-val-test: the numbers the lesson text, the two experiments and the film quote, against the code
 * that computes them (tvt.ts, tvt-alarm.ts), and the experiments pushed through their controls.
 */
import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { AlarmLab } from "./AlarmLab"
import { LeakLab, judge } from "./LeakLab"
import { QUOTED, modelValues, plainValues } from "./TvtNumbers"
import {
  DATA_RECIPE,
  FRESH,
  HONEST,
  RADII,
  REPORT,
  ROWS,
  SPLITS,
  Training,
  TRAINING,
  cachedModel,
  coinFlipPick,
  engineLogits,
  logits,
  outsideBumps,
  outsideFlipped,
  pickByValidation,
  scores,
  seenInTraining,
  sweep,
  trainModel,
  type SplitMode,
} from "./tvt"
import { ALARM_GOAL, ALARM_VAL, ALL_GOOD, THRESHOLD, countsAt, goalWindow, meetsGoal, ratesOf } from "./tvt-alarm"
import { pct, pct0 } from "./tvt-format"

afterEach(cleanup)

const values = () => ({ ...plainValues(), ...modelValues((m, r) => trainModel(m, r)) })

describe("the data and the two splits", () => {
  it("150 samples measured three times: 450 rows, split 270 : 90 : 90 both ways", () => {
    expect(ROWS.length).toBe(DATA_RECIPE.items * DATA_RECIPE.repeats)
    expect(ROWS.length).toBe(450)
    for (const mode of ["row", "item"] as SplitMode[]) {
      const s = SPLITS[mode]
      expect([s.train.length, s.val.length, s.test.length]).toEqual([270, 90, 90])
      expect(new Set([...s.train, ...s.val, ...s.test]).size).toBe(450)
    }
    // a sample's rows are a few thousandths apart and share their kind
    for (let item = 0; item < DATA_RECIPE.items; item++) {
      const rows = ROWS.filter((r) => r.item === item)
      expect(rows.length).toBe(3)
      expect(new Set(rows.map((r) => r.y)).size).toBe(1)
      for (const r of rows) expect(Math.hypot(r.x[0] - rows[0].x[0], r.x[1] - rows[0].x[1])).toBeLessThan(0.03)
    }
  })

  it("rows shuffled: 81 of the 90 validation rows have a row of the same sample in training; kept together: none", () => {
    expect(seenInTraining("row", "val").length).toBe(81)
    expect(seenInTraining("row", "test").length).toBeGreaterThan(70)
    expect(seenInTraining("item", "val")).toEqual([])
    expect(seenInTraining("item", "test")).toEqual([])
    expect(values().seenVal).toBe("81")
    expect(values().seenTest).toBe("78")
    expect(values().valRows).toBe("90")
  })

  it("the new samples are drawn apart from the 150 (no sample of theirs is in any part)", () => {
    expect(FRESH.length).toBe(DATA_RECIPE.fresh)
    expect(FRESH.every((f) => f.item < 0)).toBe(true)
  })
})

describe("the classifier", () => {
  it("trained a few steps at a time is the same model as trained in one go", () => {
    const t = new Training("item", 0.2)
    while (!t.step(7));
    expect(t.done).toBe(TRAINING.steps)
    const a = t.model()
    const b = trainModel("item", 0.2)
    expect(Array.from(a.w)).toEqual(Array.from(b.w))
    expect(a.b).toBe(b.b)
  })

  it("the fast forward pass is the engine's Linear on the same features", () => {
    const m = trainModel(REPORT.mode, REPORT.radius)
    const xs = FRESH.slice(0, 50).map((f) => f.x)
    const fast = logits(m, xs)
    const engine = engineLogits(m, xs)
    fast.forEach((z, i) => expect(z).toBeCloseTo(engine[i], 3))
  })

  it("the report's radius is what validation picks with rows shuffled; 0.6 is what it picks with samples kept together", () => {
    expect(pickByValidation(sweep("row"))).toBe(REPORT.radius)
    expect(pickByValidation(sweep("item"))).toBe(HONEST.radius)
    expect(REPORT.mode).toBe("row")
    expect(HONEST.mode).toBe("item")
  })

  it("the numbers the text and the film quote", () => {
    const v = values()
    expect(v.reportRadius).toBe("0.07")
    expect(v.reportTrain).toBe("100.0%")
    expect(v.reportVal).toBe("97.8%")
    expect(v.reportTest).toBe("94.4%")
    expect(v.reportFresh).toBe("79.0%")
    expect(v.honestRadius).toBe("0.6")
    expect(v.honestVal).toBe("85.6%")
    expect(v.honestTest).toBe("86.7%")
    expect(v.honestFresh).toBe("86.7%")
    expect(v.itemAtReport).toBe("75.6%")
    expect(v.items).toBe("150")
    expect(v.rows).toBe("450")
  })

  it("with rows shuffled, validation is never below its honest counterpart, and it prefers the memorising radii", () => {
    const row = sweep("row")
    const item = sweep("item")
    row.forEach((r, i) => expect(r.scores.val).toBeGreaterThanOrEqual(item[i].scores.val))
    // 半径越小，越能贴着每个点背下来: up to 0.12, both splits fit every training row
    for (const r of [...row, ...item].filter((x) => x.radius <= 0.12)) expect(r.scores.train).toBe(1)
    // new samples: at the smallest radius 64.6% of them sit outside every bump (all below a tenth of the peak)
    expect(outsideBumps(REPORT.mode, RADII[0])).toBeCloseTo(0.646, 3)
    expect(values().outsideSmallest).toBe("64.6%")
    // of those 1,293 points, 60 already have a score on the other side of b (facts #33)
    expect(outsideFlipped(REPORT.mode, RADII[0])).toEqual({ outside: 1293, flipped: 60 })
    expect(values().outsideFlipped).toBe("60")
    expect(outsideBumps(REPORT.mode, RADII[0])).toBeGreaterThan(outsideBumps(REPORT.mode, REPORT.radius))
    // the leak changed the ranking, not just the level: the shuffled split's pick is among the worst honestly
    const honestAtReport = item.find((x) => x.radius === REPORT.radius)!.scores.val
    expect(honestAtReport).toBeLessThan(item.find((x) => x.radius === HONEST.radius)!.scores.val - 0.05)
    // and on new samples the report's model is worse than the honest pick
    const report = scores(trainModel(REPORT.mode, REPORT.radius))
    const honest = scores(trainModel(HONEST.mode, HONEST.radius))
    expect(report.fresh).toBeLessThan(honest.fresh - 0.05)
  })

  it("every key the lesson text uses is a number the code gives", () => {
    const mdx = readFileSync("src/content/generalize/train-val-test.mdx", "utf8")
    const keys = [...mdx.matchAll(/<TvtNum k="([^"]+)"/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(10)
    const v = values()
    for (const k of keys) expect(v[k], k).toBeTruthy()
    // the models the text quotes are the ones TvtNum asks the store for
    expect(QUOTED).toContainEqual(REPORT)
    expect(QUOTED).toContainEqual(HONEST)
  })
})

describe("picking the best of many by one score", () => {
  it("on coin-flip labels, the best of 100 on validation gets 67% there and 48% on the test set (this seed)", () => {
    const c = coinFlipPick()
    expect(c.valAcc.length).toBe(100)
    expect(pct0(c.bestVal)).toBe("67%")
    expect(pct0(c.bestTest)).toBe("48%")
    expect(Math.max(...c.valAcc)).toBe(c.bestVal)
    // the others average about a coin flip
    expect(Math.abs(c.meanVal - 0.5)).toBeLessThan(0.02)
    const v = values()
    expect(v.coinVal).toBe("67%")
    expect(v.coinTest).toBe("48%")
  })
})

describe("finding the defective parts", () => {
  it("5% defective; never raising an alarm scores 95.0%", () => {
    expect(ALARM_VAL.filter((p) => p.y).length).toBe(100)
    expect(ratesOf(ALL_GOOD).accuracy).toBe(0.95)
    expect(ratesOf(ALL_GOOD).recall).toBe(0)
    expect(values().allGood).toBe("95.0%")
    expect(values().rate).toBe("5%")
  })

  it("at the start (0.5): accuracy 96.7%, recall 42.0%, precision 84.0%", () => {
    const r = ratesOf(countsAt(THRESHOLD.start))
    expect(pct(r.accuracy)).toBe("96.7%")
    expect(pct(r.recall)).toBe("42.0%")
    expect(pct(r.precision!)).toBe("84.0%")
    expect(values().startAcc).toBe("96.7%")
    expect(values().startRecall).toBe("42.0%")
  })

  it("lowering the threshold never loses a caught part and never un-flags a good one; the goal is reachable", () => {
    let prev = countsAt(THRESHOLD.max)
    for (let k = Math.round(THRESHOLD.max * 100) - 1; k >= Math.round(THRESHOLD.min * 100); k--) {
      const c = countsAt(k / 100)
      expect(c.tp).toBeGreaterThanOrEqual(prev.tp)
      expect(c.fp).toBeGreaterThanOrEqual(prev.fp)
      prev = c
    }
    const w = goalWindow()
    expect(w).toEqual([0.09, 0.1, 0.11, 0.12, 0.13])
    expect(meetsGoal(ratesOf(countsAt(THRESHOLD.start)))).toBe(false)
    expect(ALARM_GOAL).toEqual({ recall: 0.8, precision: 0.3 })
    // in the goal window accuracy is below the 95% of never raising an alarm: accuracy goes the other way
    for (const t of w) expect(ratesOf(countsAt(t)).accuracy).toBeLessThan(0.95)
    // 「召回率接近翻倍，精确率掉到不足一半」: from 0.5 into the goal window
    const start = ratesOf(countsAt(THRESHOLD.start))
    for (const t of w) {
      const r = ratesOf(countsAt(t))
      expect(r.recall / start.recall).toBeGreaterThan(1.85)
      expect(r.recall / start.recall).toBeLessThanOrEqual(2.0)
      expect(r.precision! / start.precision!).toBeLessThan(0.5)
    }
  })
})

describe("the experiments", () => {
  it("the leak lab's goals: fixing the split, then one test of the validation pick", () => {
    const none = { row: [], item: [] }
    expect(judge("row", REPORT.radius, none, HONEST.radius)).toMatchObject({ clean: false, once: false, ready: false })
    expect(judge("item", REPORT.radius, none, HONEST.radius)).toMatchObject({ clean: true, once: false, ready: false })
    expect(judge("item", HONEST.radius, { row: [], item: [HONEST.radius] }, HONEST.radius)).toMatchObject({ clean: true, once: true, ready: true })
    // tested twice: no longer once, and nothing to save
    expect(judge("item", HONEST.radius, { row: [], item: [0.2, HONEST.radius] }, HONEST.radius)).toMatchObject({ once: false, ready: false, reused: true })
    // a test on the leaky split does not count against the honest test set
    expect(judge("item", HONEST.radius, { row: [REPORT.radius], item: [HONEST.radius] }, HONEST.radius)).toMatchObject({ once: true, ready: true })
    // tested another radius once: the goal wants the validation pick, and the card only takes the same model
    expect(judge("item", 0.2, { row: [], item: [0.2] }, HONEST.radius)).toMatchObject({ once: false, ready: false })
  })

  it("the leak lab: fix the split, pick 0.6, test once, and the model can be kept", () => {
    for (const r of RADII) for (const m of ["row", "item"] as SplitMode[]) trainModel(m, r)
    expect(cachedModel("item", HONEST.radius)).toBeTruthy()
    render(<LeakLab />)
    expect(screen.getByText(/这就是报告里的模型/)).toBeTruthy()
    act(() => {
      fireEvent.click(screen.getByRole("radio", { name: "同一样本的三行分在一起" }))
    })
    const slider = screen.getByRole("slider") as HTMLInputElement
    act(() => {
      fireEvent.change(slider, { target: { value: String(RADII.indexOf(HONEST.radius as (typeof RADII)[number])) } })
    })
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "用测试集评一次" }))
    })
    expect(screen.getByText(/测试集评了一次：86.7%/)).toBeTruthy()
    const save = screen.getByRole("button", { name: "存为我的模型" }) as HTMLButtonElement
    expect(save.disabled).toBe(false)
  })

  it("the alarm lab at both ends of its slider says what it sees, without NaN", () => {
    render(<AlarmLab />)
    const slider = screen.getByRole("slider") as HTMLInputElement
    for (const v of [THRESHOLD.min, THRESHOLD.max]) {
      act(() => {
        fireEvent.change(slider, { target: { value: String(v) } })
      })
      expect(document.body.textContent).not.toMatch(/NaN|undefined/)
    }
  })
})
