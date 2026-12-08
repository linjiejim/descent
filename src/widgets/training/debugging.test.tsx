/**
 * 训练诊断 (training/debugging): every run the lesson shows is the engine's and reproducible, the snapshot the film and
 * the text read is what the experiments train, each of the five cases has the shape the notes say and the cure
 * cures it, and the controls give no NaN at either end. Facts: docs/facts/training/debugging.md.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import {
  CASES,
  CHANCE,
  DATA,
  DATA_RECIPE,
  EVAL_EVERY,
  FILM_SETUPS,
  LR_STEPS,
  RECIPE,
  RESCUE_GOAL,
  RESCUE_START,
  STEP_RANGE,
  TRAIN_SIZES,
  WIDTHS,
  NEAR_CHANCE,
  STILL_FALLING,
  TAIL,
  TURNED_UP,
  DISTINCTION,
  CAUSES,
  Run,
  accuracy,
  deadNeurons,
  diagnose,
  finishedRun,
  probGrid,
  runTo,
  summarize,
} from "./debugging"
import { CaseLab, CURE_BAR, guessNote, setupText } from "./CaseLab"
import { DebugRescueLab, START_KNOBS, changedKnobs, keptSummary, rescueNote, toSetup } from "./DebugRescueLab"
import { DbgNum, S, dbgValue, runs } from "./DebugNum"
import { GRID_N, SNAPSHOT_SETUPS, snapshotRun, type SnapshotKey } from "./snapshot"
import snapshot from "./debugging-runs.json"
import { fLoss } from "./debug-format"
import { LOSS_Y, lossYMax } from "./DebugCharts"

afterEach(cleanup)

const near = (a: number, b: number, tol = 1e-5) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol)

describe("the data", () => {
  it("is 600 spiral points, two classes in equal halves in each split", () => {
    expect(DATA.train.points.length).toBe(DATA_RECIPE.train)
    expect(DATA.val.points.length).toBe(DATA_RECIPE.val)
    const count = (l: number[]) => [l.filter((x) => x === 0).length, l.filter((x) => x === 1).length]
    expect(count(DATA.train.labels)).toEqual([200, 200])
    expect(count(DATA.val.labels)).toEqual([100, 100])
    // the first 80 and the first 20 training points are halves too, so 瞎猜 is the same line in every run
    expect(count(DATA.train.labels.slice(0, 80))).toEqual([40, 40])
    expect(count(DATA.train.labels.slice(0, 20))).toEqual([10, 10])
  })
  it("the loss of saying 50 / 50 is ln 2", () => {
    near(CHANCE, Math.log(2), 1e-12)
    expect(dbgValue("chance")).toBe("0.693")
  })
})

describe("the runs", () => {
  it("are deterministic: the same setup gives the same curves", () => {
    const a = runTo({ ...RECIPE, steps: 60 })
    const b = runTo({ ...RECIPE, steps: 60 })
    expect(Array.from(a.train)).toEqual(Array.from(b.train))
    expect(Array.from(a.val)).toEqual(Array.from(b.val))
  })
  it("advancing a few steps at a time gives the same run as training straight through", () => {
    const a = runTo({ ...RECIPE, steps: 55 })
    const b = new Run({ ...RECIPE, steps: 55 })
    while (!b.done) b.advance(7)
    expect(Array.from(b.train)).toEqual(Array.from(a.train))
    expect(Array.from(b.val)).toEqual(Array.from(a.val))
    expect(a.train.length).toBe(56)
    expect(a.val.length).toBe(Math.floor(55 / EVAL_EVERY) + 1)
  })
  it("the snapshot the film and the text read is what the experiments train", () => {
    for (const key of Object.keys(SNAPSHOT_SETUPS) as SnapshotKey[]) {
      const live = snapshotRun(SNAPSHOT_SETUPS[key])
      const kept = runs[key]
      expect(kept.train.length, key).toBe(live.train.length)
      kept.train.forEach((v, i) => near(v, live.train[i]))
      kept.val.forEach((v, i) => near(v, live.val[i]))
      expect(kept.dead, key).toEqual(live.dead)
      expect(kept.deadIdx, key).toEqual(live.deadIdx)
      expect(kept.valAcc, key).toBe(live.valAcc)
    }
    const grid = probGrid(runTo(FILM_SETUPS.healthy).net, GRID_N)
    expect(snapshot.grid.length).toBe((GRID_N + 1) ** 2)
    snapshot.grid.forEach((p, i) => near(p, grid[i], 1e-3))
  }, 60_000)
})

describe("the five cases", () => {
  it("each one's curves have the shape the notes call it, and the cure cures it", () => {
    for (const c of CASES) {
      const r = finishedRun(c.setup)
      expect(diagnose(r), c.id).toBe(c.cause)
      const cured = finishedRun(c.cure)
      const s = summarize(cured)
      expect(s.valEnd, c.id).toBeLessThan(CURE_BAR)
      expect(diagnose(cured), c.id).toBe("ok")
    }
  }, 60_000)
  it("the five causes are all different, and every case starts near ln 2", () => {
    expect(new Set(CASES.map((c) => c.cause)).size).toBe(5)
    for (const c of CASES) {
      const s = S(`case${c.id}` as SnapshotKey)
      expect(Math.abs(s.trainStart - CHANCE)).toBeLessThan(0.05)
    }
  })
  it("the five signatures: what each case's numbers are", () => {
    const [c1, c2, c3, c4, c5] = CASES.map((c) => S(`case${c.id}` as SnapshotKey))
    // 1 slow: still dropping at the end, nowhere near done
    expect(c1.trainEnd).toBeGreaterThan(0.4)
    expect(c1.valEnd).toBeLessThan(CHANCE)
    // 2 overfit: train near zero, validation turned up
    expect(c2.trainEnd).toBeLessThan(0.01)
    expect(c2.valEnd).toBeGreaterThan(c2.valMin + 0.1)
    // 3 too big: jumps at step 1, sits at ln 2
    expect(c3.trainMaxStep).toBe(1)
    expect(c3.trainMax).toBeGreaterThan(2)
    near(c3.trainEnd, CHANCE, 1e-3)
    expect(c3.valAcc).toBe(0.5)
    // 4 data bug: validation never under ln 2, training dropped
    expect(c4.valMin).toBeGreaterThan(CHANCE - 0.01)
    expect(c4.trainEnd).toBeLessThan(CHANCE - 0.05)
    expect(c4.valEnd).toBeGreaterThan(CHANCE)
    // 5 small: both flat and close, high
    expect(c5.trainEnd).toBeGreaterThan(0.5)
    expect(Math.abs(c5.valEnd - c5.trainEnd)).toBeLessThan(0.05)
  })
  it("every wrong guess gets a clue that tells it from the right diagnosis", () => {
    for (const a of CAUSES) for (const b of CAUSES) {
      if (a.id === b.id) expect(DISTINCTION[a.id][b.id]).toBe("")
      else expect(DISTINCTION[a.id][b.id]).toMatch(/区分它们的是|两条线都走平/)
    }
  })
  it("the note after a guess says right or what is different, from the run's own numbers", () => {
    const c = CASES[1]
    const r = finishedRun(c.setup)
    expect(guessNote(c, "overfit", r).tone).toBe("good")
    const bad = guessNote(c, "lrLow", r)
    expect(bad.tone).toBe("warn")
    expect(bad.text).toContain(`第 ${S("case2" as SnapshotKey).valMinStep} 步`)
    expect(setupText(CASES[3])).toContain("打乱")
  })
})

describe("the film's runs and the text's numbers", () => {
  it("the healthy run starts at 0.698, near ln 2, and ends well under it", () => {
    const h = S("healthy")
    expect(fLoss(h.trainStart)).toBe("0.698")
    expect(dbgValue("startLoss")).toBe("0.698")
    expect(h.valEnd).toBeLessThan(0.1)
    expect(h.trainEnd).toBeLessThan(h.valEnd)
  })
  it("a rate too small is still falling at the last step; too big jumps up at step 1 and ends high; a 2-wide net flattens", () => {
    const slow = S("slow")
    expect(runs.slow.train[400] - slow.trainEnd).toBeGreaterThan(0.02)
    expect(slow.trainEnd).toBeLessThan(CHANCE)
    const big = S("big")
    expect(big.trainMaxStep).toBe(1)
    expect(big.trainMax).toBeGreaterThan(big.trainStart)
    expect(big.trainEnd).toBeGreaterThan(5 * S("healthy").trainEnd)
    expect(big.trainEnd).toBeLessThan(CHANCE)
    const small = S("small")
    expect(runs.small.train[500] - small.trainEnd).toBeLessThan(0.02)
    expect(small.trainEnd).toBeGreaterThan(0.5)
    expect(small.dead.length).toBe(2)
  })
  it("the stuck run has more dead ReLUs: 9 of 16 and 11 of 16, against 3 and 1 when it trains well", () => {
    expect(S("big").dead).toEqual([9, 11])
    expect(S("healthy").dead).toEqual([3, 1])
    expect(dbgValue("bigDead1")).toBe("9")
    expect(dbgValue("bigDead2")).toBe("11")
    expect(dbgValue("healthyDead1")).toBe("3")
    expect(dbgValue("healthyDead2")).toBe("1")
    // recount from the network itself
    const r = finishedRun(FILM_SETUPS.big)
    expect(deadNeurons(r.net, DATA.train.points)).toEqual([9, 11])
  })
  it("the rescue's start overfits: validation lowest at step 170 (0.070), 0.158 at 1000", () => {
    const l = S("long")
    expect(RESCUE_START).toEqual(FILM_SETUPS.long)
    expect(l.valMinStep).toBe(170)
    expect(fLoss(l.valMin)).toBe("0.070")
    expect(fLoss(l.valEnd)).toBe("0.158")
    expect(l.valEnd).toBeGreaterThan(RESCUE_GOAL)
    expect(l.trainEnd).toBeLessThan(0.02 + 1e-9)
    expect(diagnose(finishedRun(RESCUE_START))).toBe("overfit")
  }, 60_000)
  it("20 points train to nearly zero while the validation loss ends far above ln 2; shuffled labels reach low too", () => {
    const t = S("tiny")
    expect(t.trainEnd).toBeLessThan(0.02)
    expect(t.valEnd).toBeGreaterThan(5 * CHANCE)
    expect(fLoss(t.valEnd)).toBe(dbgValue("tinyVal"))
    expect(fLoss(t.trainEnd)).toBe(dbgValue("tinyTrain"))
    expect(S("tinyShuffled").trainEnd).toBeLessThan(0.1)
    expect(S("tinyShuffled").valMin).toBeGreaterThanOrEqual(CHANCE - 0.01)
  })
  it("one change to the rescue's start is enough: fewer steps, a smaller rate, but not a smaller network", () => {
    const good = (patch: object) => summarize(finishedRun({ ...RESCUE_START, ...patch })).valEnd < RESCUE_GOAL
    expect(good({ steps: 200 })).toBe(true)
    expect(good({ lr: 0.002 })).toBe(true)
    expect(good({ width: 4 })).toBe(false)
    expect(good({ trainN: 80 })).toBe(false)
  }, 60_000)
})

describe("the controls", () => {
  it("every corner of the rescue's knobs trains to a finite curve or says it diverged, with no NaN in the readouts", () => {
    for (const lr of [LR_STEPS[0], LR_STEPS[LR_STEPS.length - 1]])
      for (const width of [WIDTHS[0], WIDTHS[WIDTHS.length - 1]])
        for (const trainN of [TRAIN_SIZES[0], TRAIN_SIZES[2]]) {
          const r = runTo({ lr, width, steps: STEP_RANGE.min, trainN })
          const s = summarize(r)
          const text = rescueNote(r).text + keptSummary({ lr, width, steps: STEP_RANGE.min, trainN }, r)
          expect(text).not.toMatch(/NaN|undefined|Infinity/)
          expect(Number.isFinite(s.valAcc)).toBe(true)
          expect(accuracy(r.net, DATA.val)).toBeGreaterThanOrEqual(0)
        }
  })
  it("the learning-rate list has every rate the text and the cases use, and the start", () => {
    for (const lr of [0.002, 0.005, 0.2, RESCUE_START.lr]) expect(LR_STEPS).toContain(lr)
    expect(LR_STEPS.indexOf(START_KNOBS.lr as never)).toBeGreaterThanOrEqual(0)
  })
  it("the thresholds the text states are the rule's", () => {
    expect(CHANCE - NEAR_CHANCE).toBeCloseTo(0.683, 3)
    expect(CHANCE - 2 * NEAR_CHANCE).toBeCloseTo(0.673, 3)
    expect([NEAR_CHANCE, TURNED_UP, STILL_FALLING, TAIL]).toEqual([0.01, 0.03, 0.02, 100])
    expect(Math.log(10)).toBeCloseTo(2.3, 1)
  })
  it("changedKnobs counts the knobs away from the start", () => {
    expect(changedKnobs(START_KNOBS)).toBe(0)
    expect(changedKnobs({ ...START_KNOBS, steps: 200 })).toBe(1)
    expect(changedKnobs({ ...START_KNOBS, steps: 200, lr: 0.002 })).toBe(2)
    expect(toSetup(START_KNOBS)).toEqual({ ...RESCUE_START, trainN: 400 })
  })
  it("the rescue lab trains and judges the start, at the shortest length, in the page", async () => {
    const { container } = render(<DebugRescueLab />)
    const sliders = Array.from(container.querySelectorAll<HTMLInputElement>("input[type=range]"))
    expect(sliders.length).toBe(2)
    for (const sl of sliders) {
      fireEvent.change(sl, { target: { value: sl.max } })
      fireEvent.change(sl, { target: { value: sl.min } })
    }
    fireEvent.click(screen.getByRole("button", { name: "训练" }))
    await waitFor(() => expect(container.textContent).toMatch(/验证损失/), { timeout: 40000 })
    await waitFor(() => expect((screen.getByRole("button", { name: "训练" }) as HTMLButtonElement).disabled).toBe(false), { timeout: 40000 })
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  }, 60_000)
  it("the case lab trains a case, takes a wrong and then a right diagnosis, and offers the cure", async () => {
    const { container } = render(<CaseLab />)
        await waitFor(() => expect((screen.getByRole("button", { name: "过拟合" }) as HTMLButtonElement).disabled).toBe(false), { timeout: 40000 })
    fireEvent.click(screen.getByRole("button", { name: "过拟合" }))
    expect(container.textContent).toContain("不像「过拟合」")
    fireEvent.click(screen.getByRole("button", { name: "学习率太小" }))
    expect(container.textContent).toContain("诊对了")
    expect(container.textContent).toContain("这份病历的设置")
    fireEvent.click(screen.getByRole("button", { name: /重新训练/ }))
    await waitFor(() => expect(container.textContent).toMatch(/改好了/), { timeout: 40000 })
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    // every case button works
    for (const c of CASES) fireEvent.click(screen.getByRole("button", { name: new RegExp(c.label) }))
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  }, 60_000)
})

describe("the revision's fixes", () => {
  it("the lowest validation step is found on unrounded values: case three's is step 170, in the snapshot and live", () => {
    expect(S("case3" as SnapshotKey).valMinStep).toBe(170)
    expect(summarize(finishedRun(CASES[2].setup)).valMinStep).toBe(170)
    expect(dbgValue("c3ValMinStep")).toBe("170")
  }, 60_000)
  it("the loss chart's axis makes room for a validation curve far above 1 (the 20-point run ends at 3.685)", () => {
    const tiny = runs.tiny
    expect(lossYMax(tiny)).toBeGreaterThanOrEqual(3.685)
    expect(lossYMax(tiny)).toBeLessThanOrEqual(LOSS_Y.cap)
    expect(lossYMax(runs.healthy)).toBe(1)
  })
  it("the 20-point run: 5.32 times ln 2, and 70% of the validation points still right", () => {
    expect(dbgValue("tinyRatio")).toBe("5.32")
    expect(dbgValue("tinyAcc")).toBe("70%")
  })
  it("a wrong guess names the clue and then the reading; the rescue note quotes what it matched", () => {
    const c = CASES[1]
    const r = finishedRun(c.setup)
    const bad = guessNote(c, "lrLow", r).text
    expect(bad.indexOf("学习率太小的线索")).toBeLessThan(bad.indexOf("这份病历的读数"))
    const long = finishedRun(RESCUE_START)
    expect(rescueNote(long).text).toContain(`第 ${S("long").valMinStep} 步最低`)
    const tinyShort = runTo({ lr: 0.02, width: 8, steps: 50, trainN: 20 })
    expect(rescueNote(tinyShort).text).not.toMatch(/NaN|undefined/)
  }, 60_000)
})

describe("DbgNum", () => {
  it("renders and refuses an unknown key", () => {
    render(<DbgNum k="chance" />)
    expect(screen.getByText("0.693")).toBeTruthy()
    expect(() => dbgValue("nope")).toThrow()
  })
})
