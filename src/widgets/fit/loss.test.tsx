/**
 * The maths behind fit/loss (src/widgets/fit/loss.ts and its two experiments): the mean squared error is the
 * engine's, the best lines are really the best (against brute-force searches), the goals are out of reach at the
 * start but reachable with values the knobs actually produce, and every number the text quotes is the one the
 * experiments show. Facts: docs/facts/fit/loss.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BEST, LANDSCAPE, N, XS, YS, engineLoss, lossAt } from "./descent"
import { f3, fLoss } from "./format"
import { isolines, sampleGrid } from "./isolines"
import {
  ABS_FINAL,
  ABS_MEETS,
  ABS_PIVOT,
  ABS_RATE,
  ABS_SETTLES,
  BEST_ABS,
  BEST_MEAN_ERROR,
  B_RANGE,
  DROPS,
  FILM_OUTLIER,
  FLAT,
  LOSS_GOALS,
  MIN_ABS,
  MIN_SQUARE,
  NEAREST,
  OUTLIER,
  SQUARE_FINAL,
  SQUARE_RATE,
  START,
  X_MEAN,
  THROUGH_TWO,
  W_RANGE,
  bestAbs,
  bestSquare,
  droppedYs,
  errorsAt,
  filmOutlier,
  judgeKnobs,
  knobValues,
  meanAbsError,
  meanError,
  meanSqError,
  outlierFits,
} from "./loss"
import { LossLab, noteFor } from "./LossLab"
import { OutlierLab, outlierNote } from "./OutlierLab"
import { lossValue } from "./LossNumbers"
import { MAP_FRAME } from "./plots"

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)))

/** The smallest of f over a grid on the map, and where. */
function gridMin(f: (w: number, b: number) => number, n = 280) {
  let best = { w: 0, b: 0, v: Infinity }
  const [w0, w1] = MAP_FRAME.x
  const [b0, b1] = MAP_FRAME.y
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const w = w0 + ((w1 - w0) * i) / n
      const b = b0 + ((b1 - b0) * j) / n
      const v = f(w, b)
      if (v < best.v) best = { w, b, v }
    }
  return best
}

describe("three ways to make one number of twelve errors", () => {
  const where = [START, FLAT, BEST, BEST_ABS, { w: 0, b: 0 }, { w: 2.2, b: -1.3 }, { w: 5, b: 4.5 }]

  it("an error is the prediction minus the data, positive where the line is above the point", () => {
    const e = errorsAt(1, 0.5)
    XS.forEach((x, i) => close(e[i], 1 * x + 0.5 - YS[i]))
    expect(e.length).toBe(N)
  })

  it("the mean squared error is the engine's mse and 梯度下降's loss", () => {
    for (const { w, b } of where) {
      close(meanSqError(w, b), lossAt(w, b), 1e-12)
      expect(Math.abs(meanSqError(w, b) - engineLoss(w, b))).toBeLessThan(1e-5 * Math.max(1, meanSqError(w, b)))
    }
  })

  it("the plain mean is w·x̄ + b − ȳ: a plane, zero along a whole line, unbounded below", () => {
    close(meanError(FLAT.w, FLAT.b), 0, 1e-12)
    close(meanError(BEST.w, BEST.b), 0, 1e-12)
    close(BEST_MEAN_ERROR, 0, 1e-12)
    // a lower line always scores lower: no lowest point
    expect(meanError(0, -100)).toBeLessThan(meanError(0, -10))
    // the flat line is obviously wrong: its squared error is far above the bottom
    expect(meanSqError(FLAT.w, FLAT.b)).toBeGreaterThan(1)
  })

  it("squares and absolute values are never negative", () => {
    for (const { w, b } of where) {
      expect(meanSqError(w, b)).toBeGreaterThanOrEqual(0)
      expect(meanAbsError(w, b)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe("the bottoms", () => {
  it("the closed form is 梯度下降's best line, and nothing on a fine grid is lower", () => {
    const s = bestSquare()
    close(s.w, BEST.w, 1e-12)
    close(s.b, BEST.b, 1e-12)
    close(MIN_SQUARE, LANDSCAPE.minLoss, 1e-12)
    expect(gridMin(meanSqError).v).toBeGreaterThanOrEqual(MIN_SQUARE - 1e-12)
  })

  it("the lowest mean squared error is above zero: the points are not on one line", () => {
    expect(MIN_SQUARE).toBeGreaterThan(0.05)
    expect(lossValue("minSquare")).toBe("0.05942")
    expect(lossValue("minSquare3")).toBe("0.059")
  })

  it("the best line passes through none of the points; lines through two points do worse", () => {
    expect(NEAREST).toBeGreaterThan(0.02)
    expect(lossValue("nearest")).toBe("0.027")
    expect(THROUGH_TWO.loss).toBeGreaterThan(MIN_SQUARE)
    expect(lossValue("throughTwo")).toBe(fLoss(THROUGH_TWO.loss))
  })

  it("the best absolute-error line (best of the 66 two-point lines) beats every point of a fine grid", () => {
    expect(gridMin(meanAbsError).v).toBeGreaterThanOrEqual(MIN_ABS - 1e-12)
    close(meanAbsError(BEST_ABS.w, BEST_ABS.b), MIN_ABS, 1e-12)
    // and it goes through its two points
    for (const i of BEST_ABS.through) close(errorsAt(BEST_ABS.w, BEST_ABS.b)[i], 0, 1e-9)
  })

  it("the absolute error's contours drawn by marching squares sit on their level", () => {
    const g = sampleGrid((w, b) => meanAbsError(w, b), MAP_FRAME.x, MAP_FRAME.y, 98, 112)
    for (const gap of [0.1, 0.8, 3.2]) {
      const lines = isolines(g, MIN_ABS + gap)
      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) for (const [w, b] of line) expect(Math.abs(meanAbsError(w, b) - (MIN_ABS + gap))).toBeLessThan(0.02)
    }
  })
})

describe("the first experiment's goals", () => {
  const ws = knobValues(W_RANGE)
  const bs = knobValues(B_RANGE)

  it("the knobs span the loss map, 0.01 a notch", () => {
    expect(ws[0]).toBe(-2)
    expect(ws[ws.length - 1]).toBe(5)
    expect(bs[0]).toBe(-3.5)
    expect(bs[bs.length - 1]).toBe(4.5)
  })

  it("none is met at the start", () => {
    const j = judgeKnobs(START.w, START.b)
    expect(j.rough || j.bottom || j.zero).toBe(false)
    expect(lossValue("startLoss")).toBe("5.023")
  })

  it("the bottom's bar is 0.005 above the lowest loss and reachable with the knobs' values", () => {
    expect(LOSS_GOALS.bottom).toBeGreaterThan(MIN_SQUARE)
    expect(LOSS_GOALS.bottom - MIN_SQUARE).toBeLessThan(0.0051)
    const w = Math.round(BEST.w * 100) / 100
    const b = Math.round(BEST.b * 100) / 100
    expect(ws).toContain(w)
    expect(bs).toContain(b)
    expect(judgeKnobs(w, b).bottom).toBe(true)
    expect(judgeKnobs(w, b).rough).toBe(true)
  })

  it("a line sloping down with its errors averaging to zero exists on the knobs", () => {
    const found = ws.filter((w) => w < 0).some((w) => bs.some((b) => judgeKnobs(w, b).zero))
    expect(found).toBe(true)
    // and every such line is far from the bottom
    for (const w of [-0.5, -1]) {
      const b = Math.round((meanError(0, 0) * -1 - w * (meanError(1, 0) - meanError(0, 0))) * 100) / 100
      const j = judgeKnobs(w, b)
      expect(j.zero).toBe(true)
      expect(j.sq).toBeGreaterThan(1)
    }
  })

  it("the notes say something real everywhere", () => {
    for (const m of ["signed", "abs", "square"] as const)
      for (const { w, b } of [START, FLAT, BEST, BEST_ABS, { w: -2, b: -3.5 }, { w: 5, b: 4.5 }]) {
        const n = noteFor(m, w, b)
        expect(n.text).not.toMatch(/NaN|undefined|Infinity/)
      }
    expect(noteFor("square", BEST.w, BEST.b).tone).toBe("good")
    expect(noteFor("abs", BEST_ABS.w, BEST_ABS.b).tone).toBe("good")
    expect(noteFor("signed", FLAT.w, FLAT.b).tone).toBe("warn")
  })
})

describe("the second experiment: one point moved far", () => {
  it("moves the rightmost point, down to below the axis's lowest tick but inside the plot", () => {
    expect(OUTLIER.index).toBe(N - 1)
    expect(DROPS[0]).toBe(0)
    expect(DROPS[DROPS.length - 1]).toBe(OUTLIER.max)
    expect(droppedYs(OUTLIER.max)[OUTLIER.index]).toBeGreaterThan(-1)
  })

  it("the squared-error line follows the point in proportion, all the way", () => {
    const w0 = outlierFits(0).square.w
    const per = (outlierFits(1).square.w - w0) / 1
    expect(per).toBeLessThan(0)
    for (const d of DROPS) close(outlierFits(d).square.w, w0 + per * d, 1e-9)
    close(SQUARE_FINAL.w, w0 + per * OUTLIER.max, 1e-9)
  })

  it("the absolute-error line turns with the point a little, then stops at the drop the text says", () => {
    expect(ABS_SETTLES).toBeGreaterThan(0.4)
    expect(ABS_SETTLES).toBeLessThan(0.5)
    expect(lossValue("absSettles")).toBe("0.44")
    for (const d of DROPS) {
      const a = outlierFits(d).abs
      if (d >= ABS_SETTLES) {
        close(a.w, ABS_FINAL.w, 1e-9)
        close(a.b, ABS_FINAL.b, 1e-9)
      } else if (d > 0) expect(a.w).toBeGreaterThan(ABS_FINAL.w + 1e-3)
    }
    // the slope it starts at and stops at, as the text quotes them
    expect(lossValue("absW0")).toBe(f3(BEST_ABS.w))
    expect(lossValue("absWStop")).toBe(f3(ABS_FINAL.w))
    expect(lossValue("squareWMax")).toBe(f3(SQUARE_FINAL.w))
  })

  it("before it stops, the absolute-error line passes through the moved point and turns faster than the squared-error one", () => {
    const k = OUTLIER.index
    const w0 = outlierFits(0)
    expect(BEST_ABS.through).toContain(k)
    // the rate the text gives for each line, per unit of drop
    const sxx = XS.reduce((s, x) => s + (x - X_MEAN) ** 2, 0)
    close(SQUARE_RATE, (XS[k] - X_MEAN) / sxx, 1e-12)
    close(ABS_RATE, 1 / (XS[k] - XS[ABS_PIVOT]), 1e-12)
    expect(ABS_RATE).toBeGreaterThan(2.5 * SQUARE_RATE)
    let checked = 0
    for (const d of DROPS) {
      if (d <= 0 || d >= ABS_SETTLES) continue
      const f = outlierFits(d)
      expect([...f.abs.through].sort((a, b) => a - b)).toEqual([ABS_PIVOT, k].sort((a, b) => a - b))
      close(f.abs.w, w0.abs.w - ABS_RATE * d, 1e-9)
      close(f.square.w, w0.square.w - SQUARE_RATE * d, 1e-9)
      expect(w0.abs.w - f.abs.w).toBeGreaterThan(w0.square.w - f.square.w)
      expect(outlierNote(d)).toContain("转得比均方误差的线还快")
      checked++
    }
    expect(checked).toBe(4)
    // the turning line reaches the pivot's partner exactly at ABS_SETTLES: the final line goes through the pivot and it
    expect(ABS_FINAL.through).toContain(ABS_PIVOT)
    close(errorsAt(ABS_FINAL.w, ABS_FINAL.b, droppedYs(ABS_SETTLES))[k], 0, 1e-9)
    // as the text renders them
    expect(lossValue("absRate")).toBe("0.446")
    expect(lossValue("squareRate")).toBe("0.164")
    expect(lossValue("absPivotNo")).toBe("3")
    expect(lossValue("absMeetsNo")).toBe(String(ABS_MEETS + 1))
    expect(lossValue("absMeetsNo")).toBe("8")
    // the slider's first value past the stop is 0.5, as the text says
    expect(DROPS.find((d) => d >= ABS_SETTLES)).toBe(0.5)
    expect(outlierNote(0.5)).toContain("停在")
  })

  it("on every slider value the absolute-error line is the best, by a fine grid, and the only best of the two-point lines", () => {
    for (const d of [0, 0.2, 0.5, 2, 5]) {
      const ys = droppedYs(d)
      const a = bestAbs(ys)
      expect(gridMin((w, b) => meanAbsError(w, b, ys), 200).v).toBeGreaterThanOrEqual(a.loss - 1e-12)
    }
    for (const d of DROPS) {
      const ys = droppedYs(d)
      const a = bestAbs(ys)
      // any other two-point line that ties it is the same line
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++) {
          const w = (ys[j] - ys[i]) / (XS[j] - XS[i])
          const b = ys[i] - w * XS[i]
          if (meanAbsError(w, b, ys) < a.loss + 1e-9) {
            expect(Math.abs(w - a.w)).toBeLessThan(1e-6)
            expect(Math.abs(b - a.b)).toBeLessThan(1e-6)
          }
        }
    }
  })

  it("the notes have numbers, never NaN", () => {
    for (const d of DROPS) expect(outlierNote(d)).not.toMatch(/NaN|undefined|Infinity/)
    expect(outlierNote(3)).toContain(f3(ABS_FINAL.w))
  })
})

describe("the film's far point is another point, moved another way", () => {
  it("point 6 up by 3: its square is over ten times the other eleven together; its absolute value about 1.3 times", () => {
    expect(FILM_OUTLIER.index).not.toBe(OUTLIER.index)
    const f = filmOutlier()
    expect(f.squareShare).toBeGreaterThan(13)
    expect(f.squareShare).toBeLessThan(14)
    expect(f.absShare).toBeGreaterThan(1.25)
    expect(f.absShare).toBeLessThan(1.35)
    expect(lossValue("filmSquareShare")).toBe("13")
    expect(lossValue("filmAbsShare")).toBe("1.3")
    // pulled up
    expect(f.pulled.b).toBeGreaterThan(BEST.b + 0.2)
  })
})

describe("the experiments render at every extreme", () => {
  it("LossLab: every method, knobs at both ends", () => {
    const { container } = render(<LossLab />)
    for (const label of ["直接平均", "绝对值平均", "平方平均"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const slider of container.querySelectorAll<HTMLInputElement>("input[type=range]")) {
        for (const value of [slider.min, slider.max]) {
          fireEvent.change(slider, { target: { value } })
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
      }
    }
    cleanup()
  })

  it("OutlierLab: the point at both ends", () => {
    const { container } = render(<OutlierLab />)
    const slider = container.querySelector<HTMLInputElement>("input[type=range]")!
    fireEvent.change(slider, { target: { value: slider.max } })
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    expect(container.textContent).toContain(f3(SQUARE_FINAL.w))
    fireEvent.change(slider, { target: { value: slider.min } })
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    cleanup()
  })
})

describe("the quiz's hand arithmetic", () => {
  it("甲 (twelve errors of 0.3) beats 乙 (one error of 2) on squares, loses on absolute values", () => {
    const jia = Array(12).fill(0.3)
    const yi = [...Array(11).fill(0), 2]
    const m = (a: number[], f: (x: number) => number) => a.reduce((s, x) => s + f(x), 0) / a.length
    expect(m(jia, (x) => x * x).toFixed(2)).toBe("0.09")
    expect(m(yi, (x) => x * x).toFixed(3)).toBe("0.333")
    expect(m(jia, Math.abs).toFixed(1)).toBe("0.3")
    expect(m(yi, Math.abs).toFixed(3)).toBe("0.167")
  })
})
