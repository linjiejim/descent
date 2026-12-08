/**
 * The maths behind fit/model (src/widgets/fit/model.ts and its two experiments): learning is the engine's gradient
 * descent and lands on the least-squares line, only w and b move, a prediction needs nothing but the formula and the
 * two numbers, the curved points cannot be fitted by any line, and every number the text quotes is the one the
 * experiments show. Facts: docs/facts/fit/model.md.
 */
import { describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BEST, LANDSCAPE, N, XS, YS } from "./descent"
import { f3 } from "./format"
import { KnobLab, knobNote } from "./KnobLab"
import { LearnLab, learnNote, STEPS_PER_SECOND } from "./LearnLab"
import { B_RANGE as LOSS_B, W_RANGE as LOSS_W, START as LOSS_START } from "./loss"
import {
  B_RANGE,
  CURVE_GAP,
  DATASETS,
  DATA_ORDER,
  FAR_X,
  LEARN,
  LEARNED,
  PROBE_NEIGHBOURS,
  PROBE_X,
  RUNS,
  START,
  W_RANGE,
  X_RANGE,
  X_SPAN,
  bestWorstGap,
  curveAt,
  learnRun,
  leastSquares,
  minimaxLine,
  predict,
  sameLineOtherData,
} from "./model"
import { modelValue } from "./ModelNumbers"
import { DATA_FRAME } from "./plots"

const worstGap = (ys: readonly number[], w: number, b: number) => Math.max(...XS.map((x, i) => Math.abs(w * x + b - ys[i])))

describe("the model and its knobs", () => {
  it("is the line ŷ = w·x + b: w is how much the prediction grows per unit of x, b the prediction at x = 0", () => {
    const l = { w: 1.25, b: -0.5 }
    expect(predict(l, 0)).toBe(l.b)
    for (const x of [0, 0.7, 2, 3.2]) expect(predict(l, x + 1) - predict(l, x)).toBeCloseTo(l.w, 12)
    // turning w leaves x = 0 where it was: the line turns about (0, b)
    expect(predict({ w: 3, b: l.b }, 0)).toBe(predict(l, 0))
    // turning b moves every prediction by the same amount: the line slides
    for (const x of [0, 1.5, 3]) expect(predict({ w: l.w, b: l.b + 0.8 }, x) - predict(l, x)).toBeCloseTo(0.8, 12)
  })

  it("the first quiz: b = 0.5, w from 1 to 2, at x = 3 the prediction goes from 3.5 to 6.5, up 3 (not doubled, not up 1)", () => {
    expect(predict({ w: 1, b: 0.5 }, 3)).toBe(3.5)
    expect(predict({ w: 2, b: 0.5 }, 3)).toBe(6.5)
    expect(2 * 3 + 0.5).not.toBe(2 * 3.5)
  })

  it("the knobs span the same ranges as 损失's, and start at the same A", () => {
    expect(W_RANGE).toEqual(LOSS_W)
    expect(B_RANGE).toEqual(LOSS_B)
    expect(START).toEqual(LOSS_START)
    expect(START).toEqual({ w: -1, b: 3.5 })
    expect(X_RANGE.min).toBe(DATA_FRAME.x[0])
    expect(X_RANGE.max).toBe(DATA_FRAME.x[1])
  })

  it("asks about x = 2, which no point has: the nearest are at 1.83 and 2.16", () => {
    expect(XS).not.toContain(PROBE_X)
    expect(PROBE_NEIGHBOURS).toEqual({ below: 1.83, above: 2.16 })
  })
})

describe("three sets of twelve points", () => {
  it("the main set is 损失's and 梯度下降's; the other two share its x, sit inside the picture and are seeded", () => {
    expect(DATASETS.main.ys).toBe(YS)
    for (const id of DATA_ORDER) {
      const ys = DATASETS[id].ys
      expect(ys.length).toBe(N)
      for (const y of ys) {
        expect(y).toBeGreaterThan(DATA_FRAME.y[0] + 0.5)
        expect(y).toBeLessThan(DATA_FRAME.y[1] - 0.5)
        expect(Math.round(y * 100) / 100).toBe(y)
      }
    }
    expect(DATASETS.down.ys).toEqual([4.26, 3.56, 3.49, 4.01, 3.36, 2.56, 2.73, 2.36, 1.84, 1.38, 1.36, 0.62])
    expect(DATASETS.curve.ys).toEqual([3.75, 2.22, 1.82, 1.23, 1.31, 0.72, 0.75, 1.06, 1.36, 1.59, 2.81, 3.91])
  })

  it("the curved points are curved: high at both ends, low in the middle, around their parabola", () => {
    const ys = DATASETS.curve.ys
    expect(ys[0]).toBeGreaterThan(3)
    expect(ys[N - 1]).toBeGreaterThan(3)
    expect(Math.min(...ys)).toBeLessThan(1)
    XS.forEach((x, i) => expect(Math.abs(ys[i] - curveAt(x))).toBeLessThan(0.5))
  })
})

describe("learning: the engine's gradient descent", () => {
  it("never swings past: the learning rate is below 1/λmax, and the curvature is the same for all three sets", () => {
    expect(LEARN.lr).toBeLessThan(LANDSCAPE.overshoot)
    expect(LEARN.steps).toBe(200)
  })

  it("lands on the least-squares line of each set, to well under 0.001, and has stopped moving", () => {
    expect(leastSquares(YS).w).toBeCloseTo(BEST.w, 12)
    expect(leastSquares(YS).b).toBeCloseTo(BEST.b, 12)
    for (const id of DATA_ORDER) {
      const ls = leastSquares(DATASETS[id].ys)
      const end = LEARNED[id]
      expect(Math.abs(end.w - ls.w)).toBeLessThan(5e-4)
      expect(Math.abs(end.b - ls.b)).toBeLessThan(5e-4)
      expect(f3(end.w)).toBe(f3(ls.w))
      const run = RUNS[id]
      expect(Math.abs(run[LEARN.steps].w - run[LEARN.steps - 1].w)).toBeLessThan(1e-5)
      expect(Math.abs(run[LEARN.steps].b - run[LEARN.steps - 1].b)).toBeLessThan(1e-5)
      for (const p of run) expect(Number.isFinite(p.w) && Number.isFinite(p.b)).toBe(true)
    }
  })

  it("is deterministic, starts at A, and only ever changes w and b", () => {
    const again = learnRun(DATASETS.main.ys)
    expect(again).toEqual(RUNS.main)
    for (const id of DATA_ORDER) expect(RUNS[id][0]).toEqual(START)
    // the data a run learns from is the same before and after it
    const before = DATASETS.down.ys.slice()
    learnRun(DATASETS.down.ys)
    expect(DATASETS.down.ys).toEqual(before)
  })

  it("learns w 1.473, b 0.556 from the twelve points; −1.272, 4.547 from the ones sloping down", () => {
    expect(f3(LEARNED.main.w)).toBe("1.473")
    expect(f3(LEARNED.main.b)).toBe("0.556")
    expect(f3(LEARNED.down.w)).toBe("−1.272")
    expect(f3(LEARNED.down.b)).toBe("4.547")
    expect(LEARNED.down.w).toBeLessThan(0)
  })

  it("the prediction at x = 2 needs only the formula and the two numbers: 3.502", () => {
    expect(f3(predict(LEARNED.main, PROBE_X))).toBe("3.502")
    expect(f3(LEARNED.main.w * 2 + LEARNED.main.b)).toBe("3.502")
    // and the three numbers the text multiplies out agree when rounded
    expect(f3(Number(f3(LEARNED.main.w)) * 2 + Number(f3(LEARNED.main.b)))).toBe("3.502")
  })

  it("other points, same two numbers: a parabola-shaped shift of up to 1.226 leaves the line where it was", () => {
    const { ys, moved } = sameLineOtherData()
    expect(f3(moved)).toBe("1.226")
    const ls = leastSquares(ys)
    expect(ls.w).toBeCloseTo(BEST.w, 9)
    expect(ls.b).toBeCloseTo(BEST.b, 9)
    const end = learnRun(ys)[LEARN.steps]
    expect(f3(end.w)).toBe(f3(LEARNED.main.w))
    expect(f3(end.b)).toBe(f3(LEARNED.main.b))
    // two ends up, the middle down
    const shift = ys.map((y, i) => y - YS[i])
    expect(shift[0]).toBeGreaterThan(0)
    expect(shift[N - 1]).toBeGreaterThan(0)
    expect(shift[5]).toBeLessThan(0)
    expect(shift[6]).toBeLessThan(0)
  })
})

describe("what a line cannot do", () => {
  it("the curved points: whatever the knobs, some point is at least 1.55 from the line, straight up or down", () => {
    const { gap } = CURVE_GAP
    expect(gap).toBeGreaterThanOrEqual(1.55)
    expect(modelValue("curveGap")).toBe("1.55")
    // one line does reach it…
    const l = minimaxLine(DATASETS.curve.ys)
    expect(worstGap(DATASETS.curve.ys, l.w, l.b)).toBeCloseTo(gap, 10)
    // …and no line on a fine grid round it does better, nor on a coarse one over the whole map
    let best = Infinity
    for (let i = -100; i <= 100; i++) for (let j = -100; j <= 100; j++) best = Math.min(best, worstGap(DATASETS.curve.ys, l.w + i * 0.002, l.b + j * 0.002))
    for (let w = -2; w <= 5; w += 0.05) for (let b = -3.5; b <= 4.5; b += 0.05) best = Math.min(best, worstGap(DATASETS.curve.ys, w, b))
    expect(best).toBeGreaterThanOrEqual(gap - 1e-12)
    // the learned line does worse than that, as it must
    expect(worstGap(DATASETS.curve.ys, LEARNED.curve.w, LEARNED.curve.b)).toBeGreaterThan(gap)
  })

  it("on the straight sets the same bound is small: the curve is what a line cannot follow", () => {
    expect(bestWorstGap(YS).gap).toBeLessThan(0.5)
    expect(bestWorstGap(DATASETS.down.ys).gap).toBeLessThan(0.5)
  })

  it("outside the data the line still answers: x runs 0.16 to 2.91, and at x = 10 it says 15.286", () => {
    expect(X_SPAN).toEqual({ min: 0.16, max: 2.91 })
    expect(FAR_X).toBeGreaterThan(X_SPAN.max * 3)
    expect(f3(predict(LEARNED.main, FAR_X))).toBe("15.286")
  })
})

describe("the numbers in the text", () => {
  it("are the experiments'", () => {
    expect(modelValue("n")).toBe("12")
    expect(modelValue("startW")).toBe("−1")
    expect(modelValue("startB")).toBe("3.5")
    // the 押注题: back at start A the reading at x = 2 is −1 × 2 + 3.5
    expect(modelValue("startPred")).toBe("1.500")
    expect(modelValue("lr")).toBe("0.13")
    expect(modelValue("steps")).toBe("200")
    expect(modelValue("learnedW")).toBe("1.473")
    expect(modelValue("learnedB")).toBe("0.556")
    expect(modelValue("probeX")).toBe("2")
    expect(modelValue("probePred")).toBe("3.502")
    expect(modelValue("below")).toBe("1.83")
    expect(modelValue("above")).toBe("2.16")
    expect(modelValue("downW")).toBe("−1.272")
    expect(modelValue("downB")).toBe("4.547")
    expect(modelValue("farX")).toBe("10")
    expect(modelValue("farPred")).toBe("15.286")
    expect(modelValue("xMin")).toBe("0.16")
    expect(modelValue("xMax")).toBe("2.91")
    expect(modelValue("sameMoved")).toBe("1.226")
  })
})

describe("拧两个旋钮", () => {
  it("says what the knobs mean, and says so when the prediction leaves the picture", () => {
    expect(knobNote({ w: -1, b: 3.5 }, 2).text).toContain("x 每大 1，预测小 −1.000".replace("−", ""))
    expect(knobNote({ w: -1, b: 3.5 }, 2).text).toContain("往下斜")
    expect(knobNote({ w: 1.5, b: 0.5 }, 2).text).toContain("往上斜")
    expect(knobNote({ w: 0, b: 1 }, 2).text).toContain("平的")
    expect(knobNote({ w: 0, b: 1 }, 2).text).toContain("b 是 1.000")
    const off = knobNote({ w: 5, b: 4.5 }, 3.2)
    expect(off.tone).toBe("warn")
    expect(off.text).toContain("画面上面")
    expect(knobNote({ w: -2, b: -3.5 }, 3.2).text).toContain("画面下面")
  })

  it("every slider at both ends: no NaN, the formula and the readouts agree", () => {
    const { container } = render(<KnobLab />)
    const sliders = screen.getAllByRole("slider")
    expect(sliders.length).toBe(3)
    for (const s of sliders) {
      for (const v of [s.getAttribute("aria-valuemin"), s.getAttribute("aria-valuemax")]) {
        fireEvent.keyDown(s, { key: v === s.getAttribute("aria-valuemin") ? "Home" : "End" })
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
    cleanup()
  })

  it("starts at A, asking about x = 2", () => {
    render(<KnobLab />)
    expect(screen.getAllByText("1.500").length).toBeGreaterThan(0) // −1 × 2 + 3.5
    cleanup()
  })
})

describe("让机器自己拧", () => {
  it("says what moved and what did not, at every stage", () => {
    expect(learnNote({ data: "main", step: 0, deleted: false }).text).toContain("开始学习")
    expect(learnNote({ data: "main", step: 37, deleted: false }).text).toContain("学到第 37 步")
    const end = learnNote({ data: "main", step: LEARN.steps, deleted: false }).text
    expect(end).toContain("w 从 −1.000 变成 1.473")
    expect(end).toContain("b 从 3.500 变成 0.556")
    expect(end).toContain("就是这两个数")
    expect(learnNote({ data: "down", step: LEARN.steps, deleted: false }).text).toContain("w 是负的")
    expect(learnNote({ data: "curve", step: LEARN.steps, deleted: false }).text).toContain("贴不上")
    expect(learnNote({ data: "main", step: 0, deleted: true }).text).toContain("回放已停用")
    const gone = learnNote({ data: "main", step: LEARN.steps, deleted: true }).text
    expect(gone).toContain("还是 3.502")
  })

  it("plays the 200 steps in four seconds", () => {
    expect(LEARN.steps / STEPS_PER_SECOND).toBe(4)
  })

  it("renders every set without NaN; deleting the points keeps the prediction and stops learning", () => {
    const { container } = render(<LearnLab />)
    for (const label of ["往下斜的点", "弯的点", "这 12 个点"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
    const before = screen.getAllByText("1.500").length
    fireEvent.click(screen.getByRole("switch"))
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    expect(screen.getAllByText("1.500").length).toBe(before)
    expect((screen.getByRole("button", { name: "开始学习" }) as HTMLButtonElement).disabled).toBe(true)
    expect(container.querySelectorAll("circle").length).toBeGreaterThan(0)
    cleanup()
  })

  it("拿走这些点 then 回到起点: the reading holds, then goes back to the start line's", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] })
    try {
      render(<LearnLab />)
      const prediction = () => screen.getByText("x = 2 时的预测", { exact: true }).parentElement?.textContent
      fireEvent.click(screen.getByRole("button", { name: "开始学习" }))
      act(() => vi.advanceTimersByTime(4100))
      expect(prediction()).toContain("3.502")

      const takeAway = screen.getByRole("switch", { name: "拿走这些点" })
      fireEvent.click(takeAway)
      expect(takeAway.getAttribute("aria-checked")).toBe("true")
      expect(prediction()).toContain("3.502")

      fireEvent.click(screen.getByRole("button", { name: "回到起点" }))
      expect(takeAway.getAttribute("aria-checked")).toBe("true")
      expect(prediction()).toContain("1.500")
    } finally {
      cleanup()
      vi.runOnlyPendingTimers()
      vi.useRealTimers()
    }
  })
})
