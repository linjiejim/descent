/**
 * fit/loss: the maths (src/widgets/fit/loss.ts) and the two experiments (loss-rounds.ts, JudgeLab, BlindLossLab).
 * The mean squared error is the engine's, the best lines are really the best (against brute-force searches), the
 * rounds hold their rules over hundreds of seeds, nothing gives an answer away before the reader answers, and every
 * sentence's numbers are the ones computed from the round on screen. Facts: docs/facts/fit/loss.md.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BEST, LANDSCAPE, N, XS, YS, engineLoss, lossAt } from "./descent"
import { f3, fLoss } from "./format"
import { isolines, sampleGrid } from "./isolines"
import {
  BEST_ABS,
  BEST_MEAN_ERROR,
  B_RANGE,
  FLAT,
  MIN_ABS,
  MIN_SQUARE,
  START,
  W_RANGE,
  bestSquare,
  errorsAt,
  filmOutlier,
  meanAbsError,
  meanError,
  meanSqError,
  type Line,
} from "./loss"
import {
  FIRST_SEEDS,
  NAMES,
  ROUND_Y,
  atBottom,
  blindLoss,
  blindText,
  judgeText,
  lossesOf,
  makeBlind,
  mapText,
  makeRound,
  moveText,
  roundSeed,
  sameGap,
  separation,
  shownPair,
  thirdLine,
  verdictText,
  whyText,
  winnerOf,
  ysAt,
  type Round,
} from "./loss-rounds"
import { ASK, JudgeLab } from "./JudgeLab"
import { BlindLossLab } from "./BlindLossLab"
import { JUDGE_KEY } from "./loss-judge-store"
import { lossValue } from "./LossNumbers"
import { DATA_FRAME, MAP_FRAME, scales } from "./plots"
import { PointsPlot } from "./loss-draw"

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

  it("the lowest losses are above zero: the points are not on one line", () => {
    expect(MIN_SQUARE).toBeGreaterThan(0.05)
    expect(lossValue("minSquare")).toBe("0.05942")
    expect(MIN_SQUARE.toFixed(3)).toBe("0.059")
    expect(lossValue("minAbs3")).toBe("0.187")
  })

  it("the best absolute-error line (best of the 66 two-point lines) beats every point of a fine grid", () => {
    expect(gridMin(meanAbsError).v).toBeGreaterThanOrEqual(MIN_ABS - 1e-12)
    close(meanAbsError(BEST_ABS.w, BEST_ABS.b), MIN_ABS, 1e-12)
    for (const i of BEST_ABS.through) close(errorsAt(BEST_ABS.w, BEST_ABS.b)[i], 0, 1e-9)
  })

  it("marching squares puts a contour on its level", () => {
    const g = sampleGrid((w, b) => meanAbsError(w, b), MAP_FRAME.x, MAP_FRAME.y, 98, 112)
    for (const gap of [0.1, 0.8, 3.2]) {
      const lines = isolines(g, MIN_ABS + gap)
      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) for (const [w, b] of line) expect(Math.abs(meanAbsError(w, b) - (MIN_ABS + gap))).toBeLessThan(0.02)
    }
  })
})

const SEEDS = Array.from({ length: 600 }, (_, i) => i + 1)
const ROUNDS = SEEDS.map(makeRound)
const offsets = (r: Round) => (r.far ? Array.from({ length: Math.round(r.far.max * 10) + 1 }, (_, i) => i / 10) : [])

describe("rounds of 两条线，谁错得少", () => {
  it("every seed makes a round, the same one every time, that can be told apart", () => {
    expect(JSON.stringify(makeRound(17))).toBe(JSON.stringify(makeRound(17)))
    for (const r of ROUNDS) {
      expect(separation(...r.lines)).toBeGreaterThanOrEqual(0.3)
      const v = lossesOf("square", r)
      const ratio = Math.max(...v) / Math.min(...v)
      expect(ratio).toBeGreaterThanOrEqual(1.12)
      expect(ratio).toBeLessThanOrEqual(1.8)
      expect(f3(v[0])).not.toBe(f3(v[1]))
      for (const y of r.ys) {
        expect(y).toBeGreaterThanOrEqual(ROUND_Y.lo)
        expect(y).toBeLessThanOrEqual(ROUND_Y.hi)
      }
      expect(r.kind).toBe(r.seed % 3 === 0 ? "even" : "far")
      expect(Boolean(r.far)).toBe(r.kind === "far")
      if (r.far) {
        // the far point starts where the slider starts, and the slider reaches at least that far
        expect(ysAt(r, r.far.offset)).toEqual(r.ys)
        expect(r.far.max).toBeGreaterThanOrEqual(r.far.offset)
        for (const y of ysAt(r, r.far.max)) expect(y).toBeGreaterThanOrEqual(ROUND_Y.lo - 1e-9)
      }
    }
  })

  it("no habit answers it: each side wins about half, and simple rules miss at least three times in ten", () => {
    const far = ROUNDS.filter((r) => r.far)
    const share = (f: (r: Round) => boolean, of = far) => of.filter(f).length / of.length
    const win = (r: Round) => winnerOf(lossesOf("square", r))
    expect(share((r) => win(r) === r.far!.hug)).toBeGreaterThan(0.4)
    expect(share((r) => win(r) === r.far!.hug)).toBeLessThan(0.6)
    expect(share((r) => r.far!.hug === 0)).toBeGreaterThan(0.4)
    expect(share((r) => r.far!.hug === 0)).toBeLessThan(0.6)
    const abs = (r: Round) => r.lines.map((l) => errorsAt(l.w, l.b, r.ys, r.xs).map(Math.abs))
    const near = (e: number[]) => e.filter((v) => v < 0.15).length
    // "the line close to more points", "the smaller total distance", "the smaller largest miss"
    expect(share((r) => (near(abs(r)[0]) >= near(abs(r)[1]) ? 0 : 1) === win(r), ROUNDS)).toBeLessThanOrEqual(0.7)
    expect(share((r) => winnerOf(lossesOf("abs", r)) === win(r), ROUNDS)).toBeLessThanOrEqual(0.7)
    expect(share((r) => winnerOf(abs(r).map((e) => Math.max(...e)) as [number, number]) === win(r), ROUNDS)).toBeLessThanOrEqual(0.7)
    // without a far point the two judges agree (all but a few)
    expect(share((r) => winnerOf(lossesOf("abs", r)) === win(r), ROUNDS.filter((r) => !r.far))).toBeGreaterThan(0.98)
  })

  it("the first three rounds: giving way wins on squares only; hugging wins on both; no far point", () => {
    const [a, b, c] = [1, 2, 3].map((n) => makeRound(roundSeed(n)))
    expect([roundSeed(1), roundSeed(2), roundSeed(3)]).toEqual([...FIRST_SEEDS])
    expect(winnerOf(lossesOf("square", a))).toBe(1 - a.far!.hug)
    expect(winnerOf(lossesOf("abs", a))).toBe(a.far!.hug)
    expect(winnerOf(lossesOf("square", b))).toBe(b.far!.hug)
    expect(winnerOf(lossesOf("abs", b))).toBe(b.far!.hug)
    expect(c.kind).toBe("even")
    // the answers are not all the same side
    expect(new Set([a, b, c].map((r) => winnerOf(lossesOf("square", r)))).size).toBe(2)
    // later rounds keep two with a far point, then one without
    expect([4, 5, 6, 7].map((n) => makeRound(roundSeed(n)).kind)).toEqual(["far", "far", "even", "far"])
  })

  it("the third line's errors average zero and its squares are far bigger", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const r = makeRound(roundSeed(n))
      const c = thirdLine(r)
      close(meanError(c.w, c.b, r.ys, r.xs), 0, 1e-12)
      expect(meanSqError(c.w, c.b, r.ys, r.xs)).toBeGreaterThan(1.5 * Math.max(...lossesOf("square", r)))
    }
    for (const r of ROUNDS)
      for (const o of [0, r.far?.max ?? 0]) {
        const ys = r.far ? ysAt(r, o) : r.ys
        const c = thirdLine(r, ys)
        close(meanError(c.w, c.b, ys, r.xs), 0, 1e-9)
        expect(judgeText(r, "signed", o)).toContain("直接平均给丙打 0.000")
      }
  })

  it("the sentences' numbers are this round's, at every place the far point can be", () => {
    for (const r of ROUNDS.slice(0, 120)) {
      for (const text of [verdictText(r, null), verdictText(r, 0), verdictText(r, 1), whyText(r)]) expect(text).not.toMatch(/NaN|undefined|Infinity|-/)
      expect(verdictText(r, null)).toContain(`判${NAMES[winnerOf(lossesOf("square", r))]}`)
      for (const o of offsets(r)) {
        for (const method of ["square", "abs"] as const) {
          const v = lossesOf(method, r, ysAt(r, o))
          const text = moveText(r, method, o)
          expect(text).toContain(`（甲 ${shownPair(v)[0]}，乙 ${shownPair(v)[1]}）`)
          expect(shownPair(v)[0]).not.toBe(shownPair(v)[1])
          // the side shown smaller is the side ruled for
          expect(Number(shownPair(v)[winnerOf(v)])).toBeLessThan(Number(shownPair(v)[1 - winnerOf(v)]))
          expect(text).toContain(`判${NAMES[winnerOf(v)]}（`)
          expect(text.includes("改判")).toBe(winnerOf(v) !== winnerOf(lossesOf(method, r)))
          // "the gap is unchanged" only when the point is on the same side of both lines
          const sides = r.lines.map((l) => Math.sign(errorsAt(l.w, l.b, ysAt(r, o), r.xs)[r.far!.k]))
          if (text.includes("差距没变")) {
            expect(sides[0]).toBe(sides[1])
            const before = lossesOf("abs", r)
            const now = lossesOf("abs", r, ysAt(r, o))
            close(now[1] - now[0], before[1] - before[0], 1e-9)
            close(sameGap(r, o)!, now[0] - before[0], 1e-9)
          }
        }
      }
    }
  })

  it("with no far point, the reason is not the squaring when absolute values rule the same way", () => {
    const even = ROUNDS.filter((x) => !x.far)
    const same = even.filter((r) => winnerOf(lossesOf("abs", r)) === winnerOf(lossesOf("square", r)))
    expect(same.length / even.length).toBeGreaterThan(0.95)
    for (const r of same) {
      const v = lossesOf("abs", r)
      const win = winnerOf(v)
      expect(whyText(r)).toContain(`${NAMES[1 - win]}平均 ${shownPair(v)[1 - win]}，${NAMES[win]}只有 ${shownPair(v)[win]}`)
      // the plain mean also lets a real loser off: said only when it is shown as 0.000
      const s = lossesOf("signed", r)
      const lose = 1 - winnerOf(lossesOf("square", r))
      if (judgeText(r, "signed").includes("也一样")) expect(f3(Math.abs(s[lose]))).toBe("0.000")
    }
    expect(same.some((r) => judgeText(r, "signed").includes("也一样"))).toBe(true)
  })

  it("the why-sentence's areas add up to the difference in mean squared error", () => {
    for (const r of ROUNDS.filter((x) => x.far).slice(0, 200)) {
      const nums = whyText(r).match(/\d+\.\d\d/g)!.map(Number)
      const v = lossesOf("square", r)
      expect(Math.abs(Math.abs(nums[0] - nums[1]) - N * Math.abs(v[0] - v[1]))).toBeLessThan(0.02)
    }
  })
})

describe("two losses that agree to many places", () => {
  it("get two more digits at a time, and still a winner", () => {
    expect(shownPair([0.3674960361, 0.367452837])).toEqual(["0.367496", "0.367453"])
    expect(winnerOf([0.3674960361, 0.367452837])).toBe(1)
  })
})

describe("rounds of 蒙着眼", () => {
  it("round 1 is not the course's twelve points: the film has already said their bottom", () => {
    const r = makeBlind(1)
    expect(r.ys).not.toEqual(YS)
    expect(fLoss(blindLoss(r, r.start))).toBe("8.51")
    expect(r.min.toFixed(3)).toBe("0.028")
    expect(Math.abs(r.min - MIN_SQUARE)).toBeGreaterThan(0.02)
  })

  it("every round: the bottom is well inside the knobs, a notch can reach it, and the start is at least 20 times it", () => {
    for (let n = 1; n <= 300; n++) {
      const r = makeBlind(n)
      expect(atBottom(r, { w: Math.round(r.best.w * 100) / 100, b: Math.round(r.best.b * 100) / 100 })).toBe(true)
      expect(r.best.w).toBeGreaterThanOrEqual(W_RANGE.min + 0.5)
      expect(r.best.w).toBeLessThanOrEqual(W_RANGE.max - 0.5)
      expect(r.best.b).toBeGreaterThanOrEqual(B_RANGE.min + 0.5)
      expect(r.best.b).toBeLessThanOrEqual(B_RANGE.max - 0.5)
      expect(blindLoss(r, r.start)).toBeGreaterThanOrEqual(20 * r.min)
    }
  })

  it("the verdict counts changes of hand and tells the ratio", () => {
    const r = makeBlind(1)
    const b0 = r.start.b
    const path: Line[] = [r.start, { w: 0, b: b0 }, { w: 1, b: b0 }, { w: 1, b: 1 }, { w: 1.2, b: 1 }]
    const said = blindText(r, path)
    expect(said.verdict).toContain("你在 w 和 b 之间换了 2 次")
    expect(said.verdict).toContain(fLoss(blindLoss(r, path[4])))
    expect(said.verdict).toContain(`${(blindLoss(r, path[4]) / r.min).toFixed(1)} 倍`)
    expect(said.why).toContain("山谷是斜的")
    expect(blindText(r, [r.start]).verdict).toContain("还没拧")
    expect(blindText(r, [r.start, { w: 1, b: b0 }]).verdict).toContain("只拧了 w")
    const low = { w: Math.round(r.best.w * 100) / 100, b: Math.round(r.best.b * 100) / 100 }
    expect(atBottom(r, low)).toBe(true)
    expect(blindText(r, [r.start, low]).verdict).toContain("已经很接近谷底了")
    // with the map in view: where the point is now; nothing to add when the blind try was already there
    expect(mapText(r, r.start, false)).toContain(fLoss(blindLoss(r, r.start)))
    expect(mapText(r, low, true)).toContain("找到谷底了")
    expect(mapText(r, low, false)).toBe("")
  })
})

describe("两条线，谁错得少: the component", () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.restoreAllMocks()
  })

  /** All the words a reader or a screen reader gets. */
  const said = (c: HTMLElement) => [c.textContent, ...[...c.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label"))].join(" ")

  it("before the answer: no loss, no square, no error line, no slider", () => {
    const { container } = render(<JudgeLab />)
    const r = makeRound(roundSeed(1))
    expect(screen.getByText(ASK)).toBeTruthy()
    for (const method of ["square", "abs", "signed"] as const) for (const v of lossesOf(method, r)) expect(said(container)).not.toContain(f3(Math.abs(v)))
    expect(container.querySelectorAll("[data-square], [data-error], [data-bar], input[type=range]")).toHaveLength(0)
  })

  it("answering draws both accounts, outlines each one's biggest square, and counts the round", () => {
    const { container } = render(<JudgeLab />)
    const r = makeRound(roundSeed(1))
    fireEvent.click(screen.getByRole("button", { name: "甲" }))
    expect(container.querySelectorAll("[data-largest]")).toHaveLength(2)
    expect(container.querySelectorAll("[data-bar]")).toHaveLength(2)
    expect(container.textContent).toContain(verdictText(r, 0))
    expect(container.textContent).toContain(whyText(r))
    for (const t of shownPair(lossesOf("square", r))) expect(container.querySelector("dl")!.textContent).toContain(t)
    expect(JSON.parse(localStorage.getItem(JUDGE_KEY)!)).toEqual({ same: winnerOf(lossesOf("square", r)) === 0 ? 1 : 0, total: 1 })
  })

  it("changing the judge and dragging the point recompute bars and sentence together", () => {
    const { container } = render(<JudgeLab />)
    const r = makeRound(roundSeed(1))
    fireEvent.click(screen.getByRole("button", { name: "乙" }))
    const bars = () => container.querySelector("dl")!.textContent!
    fireEvent.click(screen.getByRole("radio", { name: "绝对值平均" }))
    expect(container.textContent).toContain("赢家换了")
    for (const t of shownPair(lossesOf("abs", r))) expect(bars()).toContain(t)
    fireEvent.click(screen.getByRole("radio", { name: "直接平均" }))
    expect(container.querySelectorAll("[data-bar]")).toHaveLength(3)
    expect(container.querySelectorAll('[data-line="丙"]')).toHaveLength(2)
    expect(bars()).not.toContain("错得少")
    fireEvent.click(screen.getByRole("radio", { name: "平方平均" }))
    const slider = container.querySelector<HTMLInputElement>("input[type=range]")!
    for (const o of offsets(r)) {
      fireEvent.change(slider, { target: { value: String(o) } })
      expect(container.textContent).toContain(moveText(r, "square", o))
      for (const t of shownPair(lossesOf("square", r, ysAt(r, o)))) expect(bars()).toContain(t)
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it("asking to be shown counts nothing; the next round has no answer on it; 重来 clears the record", () => {
    const { container } = render(<JudgeLab />)
    fireEvent.click(screen.getByRole("button", { name: "拿不准，直接揭晓" }))
    expect(localStorage.getItem(JUDGE_KEY)).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "下一局" }))
    expect(container.querySelectorAll("[data-square], [data-bar]")).toHaveLength(0)
    fireEvent.click(screen.getByRole("button", { name: "甲" }))
    expect(container.textContent).toContain("1 局")
    fireEvent.click(screen.getByRole("button", { name: /恢复|重来|重置/ }))
    expect(JSON.parse(localStorage.getItem(JUDGE_KEY)!)).toEqual({ same: 0, total: 0 })
    expect(screen.getByText(ASK)).toBeTruthy()
  })

  it("still works when the browser refuses to store", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    const { container } = render(<JudgeLab />)
    fireEvent.click(screen.getByRole("button", { name: "甲" }))
    expect(container.textContent).toContain("1 局")
  })
})

describe("a prediction outside the picture", () => {
  afterEach(cleanup)

  it("is an arrow to the edge and a note, never a shortened square", () => {
    const frame = DATA_FRAME
    const line = { w: 4, b: 1 }
    const { container } = render(<PointsPlot xs={XS} ys={YS} frame={frame} lines={[]} errors={{ line, color: "red", as: "square" }} label="x" />)
    const { sy } = scales(frame)
    const errs = errorsAt(line.w, line.b)
    const out = errs.filter((e, i) => YS[i] + e > frame.y[1] || YS[i] + e < frame.y[0]).length
    expect(out).toBeGreaterThan(0)
    expect(container.querySelectorAll("[data-off]")).toHaveLength(out)
    for (const r of container.querySelectorAll("[data-square]")) {
      const i = Number(r.getAttribute("data-square"))
      close(Number(r.getAttribute("height")), Math.abs(sy(YS[i] + errs[i]) - sy(YS[i])), 1e-9)
      expect(r.getAttribute("width")).toBe(r.getAttribute("height"))
    }
    expect(container.textContent).toContain("损失按完整误差计算")
  })
})

describe("蒙着眼: the component", () => {
  afterEach(cleanup)

  it("before the reveal there is a number and two sliders, nothing to look at", () => {
    const { container } = render(<BlindLossLab />)
    expect(container.querySelectorAll("[data-point], [data-line], [data-contour], [data-cross], [data-square]")).toHaveLength(0)
    expect(container.querySelectorAll("svg[role=img]")).toHaveLength(0)
    expect(container.querySelectorAll("input[type=range]")).toHaveLength(2)
    const r = makeBlind(1)
    expect(container.querySelector("[data-loss]")!.textContent).toBe(fLoss(blindLoss(r, r.start)))
    expect(container.textContent).not.toContain(fLoss(r.min))
  })

  it("turning changes the number and keeps the lowest; the reveal shows both pictures and the next round hides them", () => {
    const { container } = render(<BlindLossLab />)
    const [w, b] = container.querySelectorAll<HTMLInputElement>("input[type=range]")
    fireEvent.change(w, { target: { value: "1.2" } })
    const low = container.querySelector("[data-loss]")!.textContent!
    const r = makeBlind(1)
    expect(low).toBe(fLoss(blindLoss(r, { w: 1.2, b: r.start.b })))
    fireEvent.change(b, { target: { value: "4.5" } })
    expect(container.textContent).toContain(`你到过的最低：${low}`)
    fireEvent.click(screen.getByRole("button", { name: "我觉得到底了，揭晓" }))
    expect(container.querySelectorAll("[data-point]")).toHaveLength(N)
    expect(container.querySelector("[data-trail]")).toBeTruthy()
    expect(container.querySelector("[data-cross]")).toBeTruthy()
    expect(container.textContent).toContain("之间换了 1 次")
    // the knobs still turn, now on the map; what was said about the blind part stays
    const [w2, b2] = container.querySelectorAll<HTMLInputElement>("input[type=range]")
    expect(container.querySelector("[data-map-said]")!.textContent).toContain("把点挪到叉上")
    fireEvent.change(w2, { target: { value: r.best.w.toFixed(2) } })
    fireEvent.change(b2, { target: { value: r.best.b.toFixed(2) } })
    expect(container.querySelector("[data-map-said]")!.textContent).toContain("找到谷底了")
    expect(container.textContent).toContain("之间换了 1 次")
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    fireEvent.click(screen.getByRole("button", { name: "下一局" }))
    expect(container.querySelectorAll("[data-point], [data-contour]")).toHaveLength(0)
    expect(container.querySelector("[data-loss]")!.textContent).toBe(fLoss(blindLoss(makeBlind(2), makeBlind(2).start)))
  })
})

describe("the film's far point ", () => {
  it("point 6 up by 3: its square is over ten times the other eleven together; its absolute value about 1.3 times", () => {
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

describe("the text's hand arithmetic", () => {
  it("甲 (one error of 2) against 乙 (twelve of 0.5): squares say 乙, absolute values say 甲", () => {
    const jia = [...Array(11).fill(0), 2]
    const yi = Array(12).fill(0.5)
    const m = (a: number[], f: (x: number) => number) => a.reduce((s, x) => s + f(x), 0) / a.length
    expect(m(jia, (x) => x * x).toFixed(3)).toBe("0.333")
    expect(m(yi, (x) => x * x)).toBe(0.25)
    expect(m(jia, Math.abs).toFixed(3)).toBe("0.167")
    expect(m(yi, Math.abs)).toBe(0.5)
    expect(2 ** 2).toBe(16 * 0.5 ** 2)
  })
})
