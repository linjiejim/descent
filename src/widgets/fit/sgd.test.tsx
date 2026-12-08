/**
 * The maths behind fit/sgd (src/widgets/fit/sgd.ts): a batch's gradient is the mean of its points' (and the engine
 * agrees), the mean over every batch is the full gradient, the spread follows the finite-population law, at the
 * bottom no batch's gradient is zero, the record fails and the rescue the text names passes, the double-precision
 * sweep agrees with the engine, and every number the lesson text quotes is the one these functions compute.
 */
import { describe, expect, it } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BEST, LANDSCAPE, STARTS, XS, YS, advance, engineStep, gradAt, lossAt, startRun } from "./descent"
import { batchNote } from "./BatchGradLab"
import { RescueLab, rescueNote } from "./RescueLab"
import { PREDICT_BATCH, QUIZ, SWEEP_SEEDS, passesFast, sgdValue, sweep } from "./SgdNumbers"
import {
  BAR,
  BATCH_SIZES,
  DECAY_TO,
  EPOCHS,
  LR_RANGE,
  MIN_LOSS,
  RECORD,
  SPOTS,
  SPOT_ORDER,
  batchOrder,
  combinations,
  engineBatchStep,
  judge,
  rateAt,
  rateValues,
  spread,
  spreadRatio,
  train,
  trainFast,
  type BatchSize,
} from "./sgd"

const A = STARTS.A
const close = (a: number, b: number, tol = 1e-4) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)))

describe("one batch's gradient", () => {
  it("is the mean of its points' gradients, and a point's is 2(ŷ − y)(x, 1)", () => {
    for (const idx of [[0], [11], [2, 7], [1, 5, 9], [0, 3, 6, 9], [0, 2, 4, 6, 8, 10]]) {
      const s = engineBatchStep(0.4, 1.7, idx, 0)
      let gw = 0
      let gb = 0
      for (const i of idx) {
        const e = 0.4 * XS[i] + 1.7 - YS[i]
        gw += (2 * e * XS[i]) / idx.length
        gb += (2 * e) / idx.length
      }
      close(s.gw, gw)
      close(s.gb, gb)
    }
  })
  it("on all twelve points is the full gradient of 梯度下降", () => {
    const s = engineBatchStep(A.w, A.b, Array.from({ length: 12 }, (_, i) => i), 0)
    const g = gradAt(A.w, A.b)
    close(s.gw, g.gw)
    close(s.gb, g.gb)
  })
  it("takes the step: w ← w − η·∂L/∂w", () => {
    const s = engineBatchStep(A.w, A.b, [3, 8], 0.1)
    close(s.nextW, A.w - 0.1 * s.gw)
    close(s.nextB, A.b - 0.1 * s.gb)
  })
})

describe("the spread of every batch (the first experiment)", () => {
  it("lists every batch: C(12, B) of them", () => {
    expect(BATCH_SIZES.map((B) => combinations(12, B).length)).toEqual([12, 66, 220, 495, 924, 1])
  })
  it("averages to the full gradient, at every spot and batch size (unbiased)", () => {
    for (const id of SPOT_ORDER)
      for (const B of BATCH_SIZES) {
        const s = spread(SPOTS[id].w, SPOTS[id].b, B)
        close(s.mean.gw, s.full.gw, 1e-4)
        close(s.mean.gb, s.full.gb, 1e-4)
      }
  })
  it("shrinks as √((n − B)/((n − 1)B)) of batch size 1, the finite-population law", () => {
    for (const id of SPOT_ORDER) {
      const one = spread(SPOTS[id].w, SPOTS[id].b, 1).rms
      for (const B of BATCH_SIZES) close(spread(SPOTS[id].w, SPOTS[id].b, B).rms / one, spreadRatio(B), 1e-4)
    }
    expect(spreadRatio(4).toFixed(3)).toBe("0.426")
    // monotone in B: 散得越小
    const r = BATCH_SIZES.map((B) => spreadRatio(B))
    for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThan(r[i - 1])
  })
  it("at A: 6.098 full, 9.456 for one point, 4 of the 12 points uphill, 4.032 for four", () => {
    const one = spread(A.w, A.b, 1)
    expect(Math.hypot(one.full.gw, one.full.gb).toFixed(3)).toBe("6.098")
    expect(one.rms.toFixed(3)).toBe("9.456")
    expect(one.downhill).toBe(8)
    expect(spread(A.w, A.b, 4).rms.toFixed(3)).toBe("4.032")
    expect(sgdValue("uphillA")).toBe("4")
    expect(sgdValue("ratio4")).toBe("0.426")
  })
  it("half way down is where full-batch descent at 0.1 first gets under 0.5, step 24", () => {
    expect(SPOTS.mid.steps).toBe(24)
    expect(lossAt(SPOTS.mid.w, SPOTS.mid.b)).toBeLessThan(0.5)
  })
  it("at the bottom the full gradient is zero and no batch of fewer than twelve has a zero gradient", () => {
    const b = SPOTS.bottom
    for (const B of BATCH_SIZES.filter((x) => x < 12)) {
      const s = spread(b.w, b.b, B)
      expect(s.downhill).toBeNull()
      expect(Math.hypot(s.full.gw, s.full.gb)).toBeLessThan(1e-4)
      for (const g of s.batches) expect(Math.hypot(g.gw, g.gb)).toBeGreaterThan(0.003)
    }
  })
  it("at the bottom, every one of the 4,094 proper subsets has a nonzero gradient: the shortest is batch size 9, 0.00126; of the sizes the page offers, 0.00338 at 4", () => {
    const b = SPOTS.bottom
    const g = Array.from({ length: 12 }, (_, i) => {
      const e = b.w * XS[i] + b.b - YS[i]
      return [2 * e * XS[i], 2 * e]
    })
    const shortest = (sizes: number[]) => {
      let best = { len: Infinity, B: 0 }
      for (const B of sizes)
        for (const c of combinations(12, B)) {
          const len = Math.hypot(c.reduce((s, i) => s + g[i][0], 0), c.reduce((s, i) => s + g[i][1], 0)) / B
          if (len < best.len) best = { len, B }
        }
      return best
    }
    const all = shortest(Array.from({ length: 11 }, (_, i) => i + 1))
    expect(all.B).toBe(9)
    expect(all.len.toFixed(5)).toBe("0.00126")
    const page = shortest([1, 2, 3, 4, 6])
    expect(page.B).toBe(4)
    expect(page.len.toFixed(5)).toBe("0.00338")
  })
  it("says it in words, with no stray numbers", () => {
    for (const id of SPOT_ORDER)
      for (const B of BATCH_SIZES) {
        const n = batchNote(id, B)
        expect(n.text).not.toMatch(/NaN|undefined|Infinity/)
      }
    expect(batchNote("A", 1).text).toContain("4 批（33%）指向上坡")
    expect(batchNote("bottom", 1).text).toContain("没有一批的梯度是 0")
    expect(batchNote("bottom", 1).text).toContain("这 12 个点的谷底")
  })
})

describe("a training run (the second experiment)", () => {
  it("each epoch is a shuffle of all twelve, cut into whole batches", () => {
    for (const B of BATCH_SIZES) {
      const order = batchOrder(B, 5, 3)
      expect(order.length).toBe((3 * 12) / B)
      for (let e = 0; e < 3; e++) {
        const epoch = order.slice((e * 12) / B, ((e + 1) * 12) / B).flat()
        expect([...epoch].sort((x, y) => x - y)).toEqual(Array.from({ length: 12 }, (_, i) => i))
      }
    }
  })
  it("the decay goes linearly from the rate to 1% of it", () => {
    const s = { lr: 0.2, decay: true }
    expect(rateAt(s, 0, 240)).toBe(0.2)
    close(rateAt(s, 239, 240), 0.2 * DECAY_TO, 1e-12)
    close(rateAt(s, 120, 240) - rateAt(s, 119, 240), rateAt(s, 1, 240) - rateAt(s, 0, 240), 1e-12)
    expect(rateAt({ lr: 0.2, decay: false }, 239, 240)).toBe(0.2)
  })
  it("the double-precision replica follows the engine's run", () => {
    for (const s of [RECORD, { ...RECORD, decay: true }, { batch: 3 as BatchSize, lr: 0.2, decay: true, seed: 9 }, { batch: 12 as BatchSize, lr: 0.25, decay: false, seed: 1 }]) {
      const a = train(s)
      const f = trainFast(s)
      expect(f.losses.length).toBe(a.points.length)
      a.points.forEach((p, i) => close(p.loss, f.losses[i], 1e-4))
    }
  })
  it("the record jumps about: last epoch 0.06017 to 0.2711, over the bar", () => {
    const v = judge(train(RECORD))
    expect(v.state).toBe("bouncing")
    expect(v.pass).toBe(false)
    expect(sgdValue("recordMin")).toBe("0.06017")
    expect(sgdValue("recordMax")).toBe("0.2711")
    expect(sgdValue("bar")).toBe("0.0644")
    expect(BAR).toBe(0.0644)
  })
  it("switching on the decay alone rescues it, on the record's order and on every one of 50 others", () => {
    const v = judge(train({ ...RECORD, decay: true }))
    expect(v.pass).toBe(true)
    expect(sgdValue("rescuedMin")).toBe("0.05955")
    expect(sgdValue("rescuedMax")).toBe("0.06024")
    for (let seed = 1; seed <= 50; seed++) expect(passesFast({ ...RECORD, decay: true, seed })).toBe(true)
  })
  it("the prediction: batch size 3 on the record narrows the jumping (80 steps) but no step of the last epoch gets under the bar", () => {
    expect(PREDICT_BATCH).toBe(3)
    const run = train({ ...RECORD, batch: PREDICT_BATCH })
    expect(run.points.length - 1).toBe(80)
    const v = judge(run)
    expect(v.pass).toBe(false)
    expect(v.lastEpoch!.min).toBeGreaterThan(BAR)
    const record = judge(train(RECORD))
    expect(v.lastEpoch!.max - v.lastEpoch!.min).toBeLessThan(0.5 * (record.lastEpoch!.max - record.lastEpoch!.min))
    expect(sgdValue("batch3Min")).toBe("0.06505")
    expect(sgdValue("batch3Max")).toBe("0.077")
    expect(sgdValue("batch3Steps")).toBe("80")
  })
  it("the second quiz: full batch at 0.2 comes down every step; batch size 1 at 0.2 jumps above the start; at a rate the slider can show near 0.05 much less; with the decay on it passes", () => {
    const full = advance(startRun(A.w, A.b), QUIZ.big, EPOCHS)
    for (let i = 1; i < full.points.length; i++) expect(full.points[i].loss).toBeLessThan(full.points[i - 1].loss)
    const big = judge(train({ ...RECORD, lr: QUIZ.big }))
    expect(big.state).not.toBe("diverged")
    expect(big.lastEpoch!.max).toBeGreaterThan(lossAt(A.w, A.b))
    expect(sgdValue("quizBigMax")).toBe("18.72")
    // 0.05 itself is not on the slider (0.0499 and 0.0501 are); the quiz names the one it uses
    expect(rateValues()).toContain(QUIZ.big)
    expect(rateValues()).toContain(QUIZ.small)
    expect(rateValues()).not.toContain(0.05)
    expect(sgdValue("quizSmall")).toBe("0.0499")
    expect(sgdValue("quizSmallMax")).toBe("0.1005")
    const decayed = judge(train({ ...RECORD, lr: QUIZ.big, decay: true }))
    expect(decayed.pass).toBe(true)
    expect(sgdValue("quizBigDecayMax")).toBe("0.06143")
  })
  it("the Deeper's sweep: a fixed rate gets through only now and then; with the decay batch sizes 1–3 have rates that always do; full batch never", () => {
    const s = sweep(SWEEP_SEEDS, 8)
    for (const B of BATCH_SIZES) expect(s.fixed[B].best).toBeLessThanOrEqual(4)
    for (const B of [1, 2, 3] as const) expect(s.decay[B].all.length).toBeGreaterThan(0)
    expect(s.decay[12].best).toBe(0)
    expect(s.fixed[12].best).toBe(0)
    expect(sgdValue("sweepSeeds")).toBe("20")
  }, 120_000)
  it("the twelve points are stored left to right (不打乱 in the text)", () => {
    for (let i = 1; i < XS.length; i++) expect(XS[i]).toBeGreaterThan(XS[i - 1])
  })
  it("never puts NaN in a note, at the slider's ends, every batch size, both schedules", () => {
    for (const lr of [LR_RANGE.min, 0.1, LR_RANGE.max])
      for (const B of BATCH_SIZES)
        for (const decay of [false, true]) {
          const run = train({ batch: B, lr, decay, seed: 2 })
          for (const p of run.points) {
            expect(Number.isFinite(p.loss)).toBe(true)
            expect(Number.isFinite(p.w)).toBe(true)
          }
          expect(rescueNote(run, judge(run)).text).not.toMatch(/NaN|undefined|Infinity/)
        }
  })
  it("a note says what the curve shows, and gives a reason only where the readings carry it", () => {
    // full batch, rate far under the line: still coming down at 20 steps, never described as jumping
    const slow = train({ batch: 12, lr: 0.01, decay: false, seed: 1 })
    expect(judge(slow).state).toBe("short")
    expect(rescueNote(slow, judge(slow)).text).not.toMatch(/来回跳|每一小批/)
    // full batch past the line, not yet diverged by the budget: climbing, with the line named
    const past = train({ batch: 12, lr: 0.28, decay: false, seed: 1 })
    expect(judge(past).state).toBe("climbing")
    expect(rescueNote(past, judge(past)).text).toContain("往上涨")
    // batch 1, a start that shoots out to thousands and comes back slowly: not blamed on a start that is too small
    const shot = train({ batch: 1, lr: 0.25, decay: true, seed: 1 })
    expect(Math.max(...shot.points.map((p) => p.loss))).toBeGreaterThan(1000)
    const shotNote = rescueNote(shot, judge(shot)).text
    expect(shotNote).not.toContain("开头太小")
    expect(shotNote).toContain("中途最高冲到")
    // the record itself
    expect(judge(train(RECORD)).state).toBe("bouncing")
    expect(rescueNote(train(RECORD), judge(train(RECORD))).text).toContain("每一小批的梯度都不是 0")
    // a decay on full batch is not told it crossed the fixed-rate line
    const wild = train({ batch: 12, lr: 0.5, decay: true, seed: 1 })
    if (wild.diverged) expect(rescueNote(wild, judge(wild)).text).not.toContain("界线")
  })
  it("the end of the curve decides the verdict: a steady rise is never 'bouncing' or 'still coming down'", () => {
    const a = train({ batch: 12, lr: 0.264, decay: false, seed: 1 })
    const ta = a.points.slice(-6).map((p) => p.loss)
    expect(ta.every((x, i) => i === 0 || x > ta[i - 1])).toBe(true)
    expect(judge(a).state).toBe("climbing")
    const b = train({ batch: 6, lr: 0.266, decay: false, seed: 1 })
    const tb = b.points.slice(-6).map((p) => p.loss)
    expect(tb.every((x, i) => i === 0 || x > tb[i - 1])).toBe(true)
    expect(judge(b).state).toBe("climbing")
    expect(rescueNote(b, judge(b)).text).not.toMatch(/来回跳|还没走到谷底|还在往下走/)
  })
  it("the slider's top end diverges, and says so", () => {
    const run = train({ batch: 1, lr: LR_RANGE.max, decay: false, seed: 2 })
    expect(run.diverged).toBe(true)
    expect(rescueNote(run, judge(run)).text).toContain("发散")
  })
  it("a diverged run is marked where it stops, on the curve and on the map", () => {
    localStorage.clear()
    const { container } = render(<RescueLab />)
    expect(container.textContent).not.toContain("发散，停在这里")
    const slider = screen.getByRole("slider")
    act(() => {
      fireEvent.change(slider, { target: { value: "1000" } })
    })
    expect(container.textContent).toContain("发散，停在这里")
    expect(container.textContent).toContain("红方块")
    cleanup()
  })
  it("the slider's values: three significant figures, 0.1 among them", () => {
    const v = rateValues()
    expect(v[0]).toBe(0.01)
    expect(v[v.length - 1]).toBe(0.5)
    expect(v).toContain(0.1)
  })
  it("the lowest loss is the one 损失 and 梯度下降 quote", () => {
    expect(MIN_LOSS).toBe(LANDSCAPE.minLoss)
    close(engineStep(BEST.w, BEST.b, 0).loss, MIN_LOSS, 1e-5)
  })
})

describe("the rescue lab and 我的模型", () => {
  it("starts on the record, cannot be saved, and can be once the decay is on", () => {
    localStorage.clear()
    render(<RescueLab />)
    const save = screen.getByRole("button", { name: "存为我的模型" }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    act(() => {
      fireEvent.click(screen.getByRole("switch", { name: /学习率逐步减小/ }))
    })
    expect(save.disabled).toBe(false)
    act(() => {
      fireEvent.click(save)
    })
    const kept = JSON.parse(localStorage.getItem("descent:my-model") ?? "{}")
    expect(kept.line.state.decay).toBe(true)
    expect(kept.line.state.batch).toBe(1)
    expect(kept.line.state.loss).toBeLessThan(BAR)
    expect(kept.line.summary).toContain("批大小 1")
    cleanup()
  })
})
