/**
 * math/derivatives: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (derivatives.ts), and the experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { derivValue } from "./DerivNumbers"
import { DownhillLab, note as downNote } from "./DownhillLab"
import { f3, fChange, fx } from "./derivFormat"
import {
  CORNER,
  CURVES,
  DIST_RANGE,
  DOWNHILL_START,
  FILM_FAR,
  FILM_NEAR,
  FILM_WALK,
  FLATS,
  HILLS,
  HILLS_VIEW,
  H_STEPS,
  OTHER,
  QUIZ_WALK,
  SLOPE_START,
  SQUARE,
  X_RANGE,
  downhill,
  downhillMove,
  hillsBend,
  leftSlope,
  lowestOn,
  meanSquared,
  meanSquaredSlope,
  moveBy,
  rightSlope,
  snapX,
  walkDownhill,
} from "./derivatives"
import { STRAIGHT, SlopeLab, bendInBox, endsOutside, note as slopeNote, zoomBox } from "./SlopeLab"

afterEach(cleanup)

/** Every place the sliders can stand: −2 … 2 on the 0.05 grid. */
const GRID: number[] = Array.from({ length: Math.round((X_RANGE.max - X_RANGE.min) / X_RANGE.step) + 1 }, (_, i) => snapX(X_RANGE.min + i * X_RANGE.step))
const DISTS: number[] = Array.from({ length: Math.round((DIST_RANGE.max - DIST_RANGE.min) / DIST_RANGE.step) + 1 }, (_, i) => Math.round(i * DIST_RANGE.step * 20) / 20)

describe("y = x² at 1: the numbers the film and the text say", () => {
  it("moving 1, 0.1, 0.01 to the right the secant's slope is 3, 2.1, 2.01; from the left 1, 1.9, 1.99", () => {
    expect([1, 0.1, 0.01].map((h) => f3(rightSlope(SQUARE.f, 1, h)))).toEqual(["3", "2.1", "2.01"])
    expect([1, 0.1, 0.01].map((h) => f3(leftSlope(SQUARE.f, 1, h)))).toEqual(["1", "1.9", "1.99"])
    expect([derivValue("r1"), derivValue("r01"), derivValue("r001")]).toEqual(["3", "2.1", "2.01"])
    expect([derivValue("l1"), derivValue("l01"), derivValue("l001")]).toEqual(["1", "1.9", "1.99"])
    expect(derivValue("d1")).toBe("2")
  })

  it("on the square curve the right secant is 2x + h and the left one 2x − h, everywhere on the sliders (推导 A)", () => {
    for (const x of GRID)
      for (const h of H_STEPS) {
        expect(rightSlope(SQUARE.f, x, h)).toBeCloseTo(2 * x + h, 9)
        expect(leftSlope(SQUARE.f, x, h)).toBeCloseTo(2 * x - h, 9)
        expect(SQUARE.d(x)).toBeCloseTo(2 * x, 12)
      }
  })

  it("the estimate from 1: 0.1 to the left, −0.2 against −0.19; 0.5 to the left, −1 (to 0) against −0.75; the gap is the step squared", () => {
    const near = moveBy(SQUARE, 1, FILM_NEAR)
    const far = moveBy(SQUARE, 1, FILM_FAR)
    expect(FILM_NEAR).toBe(-0.1)
    expect(FILM_FAR).toBe(-0.5)
    expect(near.estimate).toBeCloseTo(-0.2, 12)
    expect(near.actual).toBeCloseTo(-0.19, 12)
    expect(far.estimate).toBeCloseTo(-1, 12)
    expect(far.y0 + far.estimate).toBeCloseTo(0, 12)
    expect(far.actual).toBeCloseTo(-0.75, 12)
    for (const s of [FILM_NEAR, FILM_FAR, 0.3, -1.5]) expect(moveBy(SQUARE, 1, s).actual - moveBy(SQUARE, 1, s).estimate).toBeCloseTo(s * s, 12)
  })

  it("quiz 1: at 2 the curve is 4 times as high as at 1, the derivative only twice as large", () => {
    expect([derivValue("sq1"), derivValue("sq2")]).toEqual(["1", "4"])
    expect([derivValue("d1"), derivValue("d2")]).toEqual(["2", "4"])
    expect(GRID).toContain(2)
  })

  it("another curve through the same point with the same derivative has its valley somewhere else (推导 D)", () => {
    expect(OTHER.f(1)).toBe(SQUARE.f(1))
    expect(OTHER.d(1)).toBe(SQUARE.d(1))
    expect(OTHER.d(-1)).toBe(0)
    expect(SQUARE.d(0)).toBe(0)
    expect(OTHER.f(-1)).toBe(-1)
  })
})

describe("the hills curve", () => {
  it("its derivative is the derivative of its formula (checked against the curve, both ways)", () => {
    for (let x = -2.5; x <= 2.5; x += 0.01) {
      const e = 1e-5
      expect(HILLS.d(x)!).toBeCloseTo((HILLS.f(x + e) - HILLS.f(x - e)) / (2 * e), 6)
      expect(hillsBend(x)).toBeCloseTo((HILLS.d(x + e)! - HILLS.d(x - e)!) / (2 * e), 5)
    }
  })

  it("is flat at −1.25, 0.25 and 1.25, exactly, on the sliders' grid: valley, hilltop, valley", () => {
    expect(FLATS.map((p) => p.x)).toEqual([-1.25, 0.25, 1.25])
    for (const p of FLATS) {
      expect(GRID).toContain(p.x)
      expect(HILLS.d(snapX(p.x))).toBe(0)
    }
    expect(FLATS.map((p) => p.kind)).toEqual(["valley", "hill", "valley"])
    // the first derivative test agrees with the second derivative's sign
    expect(FLATS.map((p) => Math.sign(hillsBend(p.x)))).toEqual([1, -1, 1])
    // nowhere else on the grid is the derivative 0
    expect(GRID.filter((x) => HILLS.d(x) === 0)).toEqual([-1.25, 0.25, 1.25])
  })

  it("the left valley is the lowest point, the right one only a local minimum", () => {
    const [left, top, right] = FLATS
    expect(left.lowest).toBe(true)
    expect(right.lowest).toBe(false)
    expect(right.y).toBeGreaterThan(left.y)
    expect(top.y).toBeGreaterThan(right.y)
    // lower than its neighbours on both sides
    for (const p of [left, right]) {
      expect(HILLS.f(p.x - 0.05)).toBeGreaterThan(p.y)
      expect(HILLS.f(p.x + 0.05)).toBeGreaterThan(p.y)
    }
    expect(lowestOn(HILLS, [-2.25, 2.25]).x).toBeCloseTo(-1.25, 2)
    // beyond the picture the curve only climbs (the x⁴ wins): the derivative keeps its sign out there
    for (let x = 2; x <= 10; x += 0.5) {
      expect(HILLS.d(x)!).toBeGreaterThan(0)
      expect(HILLS.d(-x)!).toBeLessThan(0)
    }
    expect([derivValue("lowX"), derivValue("hillX"), derivValue("localX")]).toEqual(["−1.25", "0.25", "1.25"])
  })

  it("the sign of the derivative says which way is down: a small step that way always lowers the curve", () => {
    for (const x of GRID) {
      const dir = downhill(HILLS, x)
      if (dir === 0) continue
      expect(HILLS.f(x + dir * 1e-4)).toBeLessThan(HILLS.f(x))
      expect(HILLS.f(x - dir * 1e-4)).toBeGreaterThan(HILLS.f(x))
    }
  })

  it("the secants close in on the derivative: by h = 0.001 both are within 0.02 of it, everywhere on the grid", () => {
    for (const c of [SQUARE, HILLS])
      for (const x of GRID) {
        const d = c.d(x)!
        expect(Math.abs(rightSlope(c.f, x, 0.001) - d)).toBeLessThan(0.02)
        expect(Math.abs(leftSlope(c.f, x, 0.001) - d)).toBeLessThan(0.02)
        expect(Math.abs(rightSlope(c.f, x, 0.001) - d)).toBeLessThan(Math.abs(rightSlope(c.f, x, 1) - d) + 1e-12)
      }
  })
})

describe("the corner of y = |x|", () => {
  it("from the right the slope is 1, from the left −1, however close: no derivative at 0", () => {
    for (const h of H_STEPS) {
      expect(rightSlope(CORNER.f, 0, h)).toBe(1)
      expect(leftSlope(CORNER.f, 0, h)).toBe(-1)
    }
    expect(CORNER.d(0)).toBeNull()
    expect(CORNER.d(0.5)).toBe(1)
    expect(CORNER.d(-0.5)).toBe(-1)
  })
})

describe("哪边是下坡", () => {
  it("the prediction: at −1 the derivative is 0.703, down is to the left; 0.75 that way the tangent says −0.527, the curve +0.554", () => {
    const m = downhillMove(HILLS, DOWNHILL_START.x, DOWNHILL_START.dist)
    expect(DOWNHILL_START).toEqual({ x: -1, dist: 0.75 })
    expect(m.slope).toBeCloseTo(0.703125, 12)
    expect(m.dir).toBe(-1)
    expect(m.to).toBe(-1.75)
    expect(m.estimate).toBeCloseTo(-0.52734375, 12)
    expect(f3(m.actual)).toBe("0.554")
    expect(m.actual).toBeGreaterThan(0)
    // it crossed the lower valley on the way
    expect(m.to).toBeLessThan(FLATS[0].x)
    expect(FLATS[0].x).toBeLessThan(m.from)
    expect([derivValue("pX"), derivValue("pSlope"), derivValue("pDist"), derivValue("pTo"), derivValue("pEst"), derivValue("pAct")]).toEqual(["−1", "0.703", "0.75", "−1.75", "0.527", "0.554"])
    expect(derivValue("pActWords")).toBe("升高 0.554")
    // the experiment opens on it, and its estimate is on the picture
    expect(m.y0 + m.estimate).toBeGreaterThanOrEqual(HILLS_VIEW.y[0])
    expect(m.y0 + m.estimate).toBeCloseTo(0.134, 3)
  })

  it("every landing stays on the picture, from anywhere on the grid, at any distance", () => {
    for (const x of GRID)
      for (const d of DISTS) {
        const m = downhillMove(HILLS, x, d)
        expect(m.to).toBeGreaterThanOrEqual(HILLS_VIEW.x[0] - 1e-12)
        expect(m.to).toBeLessThanOrEqual(HILLS_VIEW.x[1] + 1e-12)
        expect(HILLS.f(m.to)).toBeLessThanOrEqual(HILLS_VIEW.y[1])
        expect(HILLS.d(m.to)!).toBeGreaterThanOrEqual(HILLS_VIEW.dy[0])
        expect(HILLS.d(m.to)!).toBeLessThanOrEqual(HILLS_VIEW.dy[1])
      }
    for (const x of GRID) {
      expect(HILLS.f(x)).toBeGreaterThanOrEqual(HILLS_VIEW.y[0])
      expect(HILLS.f(x)).toBeLessThanOrEqual(HILLS_VIEW.y[1])
    }
  })

  it("near, the estimate and the curve agree; the gap grows with the distance", () => {
    for (const x of GRID) {
      if (downhill(HILLS, x) === 0) continue
      const a = downhillMove(HILLS, x, 0.05)
      const b = downhillMove(HILLS, x, 0.5)
      expect(Math.abs(a.actual - a.estimate)).toBeLessThan(Math.abs(b.actual - b.estimate))
    }
  })

  it("the notes say what the numbers say, everywhere on the sliders", () => {
    expect(downNote(DOWNHILL_START.x, DOWNHILL_START.dist).text).toContain("反而升高 0.554")
    expect(downNote(DOWNHILL_START.x, DOWNHILL_START.dist).text).toContain("起步往左")
    expect(downNote(-1.25, 0.5).text).toContain("整条曲线最低")
    expect(downNote(0.25, 0.5).text).toContain("山顶")
    expect(downNote(1.25, 0.5).text).toContain("局部最低点")
    expect(downNote(-1.5, 0.05).text).toContain("差得不多")
    expect(downNote(-0.5, 0.6).text).toContain("两者差得不多")
    // every flat point names the slider as the page labels it, never a leftover placeholder
    for (const x of [-1.25, 0.25, 1.25]) expect(downNote(x, 0.5).text).toContain("「往下坡挪多远」")
    for (const x of GRID) for (const d of DISTS) expect(downNote(x, d).text).not.toContain("${")
    // a change too small to show is not called no change; 1.3 moving 0.1 is down by about 0.0003
    expect(downNote(1.3, 0.1).text).toContain("降不到 0.001")
    expect(downNote(1.3, 0.1).text).not.toContain("不变")
    for (const x of GRID) for (const d of DISTS) expect(downNote(x, d).text).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("walking downhill in small steps ends in the nearest valley the slope leads to, not always the lowest one", () => {
    const film = walkDownhill(HILLS, FILM_WALK.from, FILM_WALK.rate, FILM_WALK.steps)
    expect(film.at(-1)!).toBeCloseTo(1.25, 4)
    // every step of it went down
    for (let i = 1; i < film.length; i++) expect(HILLS.f(film[i])).toBeLessThanOrEqual(HILLS.f(film[i - 1]) + 1e-15)
    expect(walkDownhill(HILLS, QUIZ_WALK.from, QUIZ_WALK.rate, QUIZ_WALK.steps).at(-1)!).toBeCloseTo(-1.25, 6)
    expect(walkDownhill(HILLS, QUIZ_WALK.other, QUIZ_WALK.rate, QUIZ_WALK.steps).at(-1)!).toBeCloseTo(1.25, 6)
    expect([derivValue("walkFrom"), derivValue("walkEnd"), derivValue("walkFrom2"), derivValue("walkEnd2")]).toEqual(["0.2", "−1.25", "0.3", "1.25"])
    expect(derivValue("walkSlope")).toBe("0.076")
    // from 0.2 the right valley is the nearer one
    expect(Math.abs(QUIZ_WALK.from - 1.25)).toBeLessThan(Math.abs(QUIZ_WALK.from + 1.25))
  })
})

describe("挪一点点，看斜率", () => {
  it("opens where the film's example starts: y = x² at 1, moving 1", () => {
    expect(SLOPE_START).toEqual({ curve: "square", x: 1, h: 1 })
    expect(H_STEPS).toContain(SLOPE_START.h)
    expect(H_STEPS).toEqual(expect.arrayContaining([1, 0.1, 0.01, 0.001]))
  })

  it("as it opens (y = x² at 1, moving 1) both secants' far ends, (0, 0) and (2, 4), are inside the zoomed box", () => {
    const b = zoomBox(SQUARE, SLOPE_START.x, SLOPE_START.h)
    for (const end of [SLOPE_START.x + SLOPE_START.h, SLOPE_START.x - SLOPE_START.h]) {
      expect(end).toBeGreaterThanOrEqual(b.x[0])
      expect(end).toBeLessThanOrEqual(b.x[1])
      expect(SQUARE.f(end)).toBeGreaterThanOrEqual(b.y[0])
      expect(SQUARE.f(end)).toBeLessThanOrEqual(b.y[1])
    }
    expect(endsOutside(SQUARE, 1, 1)).toBe(false)
    expect(endsOutside(SQUARE, 2, 1)).toBe(true)
    expect(endsOutside(HILLS, -2, 0.5)).toBe(true)
    expect(slopeNote(HILLS, -2, 1).text).toContain("继续缩小")
  })

  it("the zoomed box keeps both secants' far ends in view once it is smaller than the whole picture, and shrinks with h", () => {
    for (const c of CURVES)
      for (const x of GRID) {
        let last = Infinity
        for (const h of [...H_STEPS].reverse()) {
          const b = zoomBox(c, x, h)
          expect(b.w).toBeLessThanOrEqual(last + 1e-12)
          last = b.w
          if (b.zoom > 1.01) {
            for (const end of [x + h, x - h]) {
              const y = c.f(end)
              expect(end).toBeGreaterThanOrEqual(b.x[0])
              expect(end).toBeLessThanOrEqual(b.x[1])
              expect(y).toBeGreaterThanOrEqual(b.y[0])
              expect(y).toBeLessThanOrEqual(b.y[1])
            }
          }
        }
      }
  })

  it("at the smallest step the piece of curve in the box is nearly straight everywhere; the note says straight only when it is", () => {
    for (const c of [SQUARE, HILLS])
      for (const x of GRID) {
        expect(bendInBox(c, x, 0.001)!, `${c.id} at ${x}`).toBeLessThan(STRAIGHT)
        for (const h of H_STEPS) {
          const n = slopeNote(c, x, h).text
          if (n.includes("几乎是直的")) expect(bendInBox(c, x, h)!).toBeLessThan(STRAIGHT)
        }
      }
    expect(slopeNote(HILLS, -2, 0.002).text).toContain("还看得出弯")
    expect(bendInBox(CORNER, 0, 0.01)).toBeNull()
  })

  it("the notes: far apart, then close in on the derivative; flat at the hilltop; a corner at 0", () => {
    expect(slopeNote(SQUARE, 1, 1).text).toContain("还差 2")
    expect(slopeNote(SQUARE, 1, 0.01).text).toContain("都挨着导数 2")
    expect(slopeNote(HILLS, 0.25, 0.001).text).toContain("切线是水平的")
    expect(slopeNote(CORNER, 0, 0.001).text).toContain("没有导数")
    expect(slopeNote(CORNER, 0.5, 1).text).toContain("跨过了 0 处的尖角")
    expect(slopeNote(CORNER, 1, 0.5).text).toContain("同一段直线上")
    for (const c of CURVES) for (const x of GRID) for (const h of H_STEPS) expect(slopeNote(c, x, h).text).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe("one number for a set of numbers (the last Deeper)", () => {
  it("the mean-squared error is lowest at the mean, where its derivative is 0", () => {
    const ys = [2, 3, 7]
    expect(meanSquaredSlope(ys, 4)).toBe(0)
    expect(meanSquared(ys, 4)).toBeCloseTo(14 / 3, 12)
    for (let c = 0; c <= 8; c += 0.25) {
      expect(meanSquared(ys, c)).toBeGreaterThanOrEqual(meanSquared(ys, 4))
      const e = 1e-6
      expect(meanSquaredSlope(ys, c)).toBeCloseTo((meanSquared(ys, c + e) - meanSquared(ys, c - e)) / (2 * e), 5)
    }
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it("挪一点点，看斜率: every curve, both sliders to both ends", () => {
    const { container } = render(<SlopeLab />)
    expect(container.textContent).toContain("还差 2")
    for (const name of CURVES.map((c) => c.name)) {
      fireEvent.click(screen.getByRole("radio", { name }))
      for (const s of sliders())
        for (const v of [s.min, s.max, "0"]) {
          push(s, v)
          expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        }
    }
    fireEvent.click(screen.getByRole("radio", { name: CORNER.name }))
    push(sliders()[0], "0")
    push(sliders()[1], "0")
    expect(container.textContent).toContain("没有导数")
  })

  it("哪边是下坡: both sliders to both ends, and onto the flat points", () => {
    const { container } = render(<DownhillLab />)
    expect(container.textContent).toContain("反而升高 0.554")
    for (const s of sliders())
      for (const v of [s.min, s.max]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    for (const p of FLATS) {
      push(sliders()[0], String(p.x))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      expect(container.textContent).toContain("导数是 0")
    }
  })

  it("formats as typed", () => {
    expect(fx(-1.25)).toBe("−1.25")
    expect(fx(0.30000000000000004)).toBe("0.3")
    expect(f3(2.0100000000000007)).toBe("2.01")
    expect(f3(-0.52734375)).toBe("−0.527")
    expect(f3(1e-9)).toBe("0")
    expect(fChange(0.4)).toBe("升高 0.4")
    expect(fChange(0)).toBe("不变")
    expect(fChange(-0.000292)).toBe("降不到 0.001")
    expect(fChange(0.0001)).toBe("升高不到 0.001")
    expect(fChange(-0.19)).toBe("降 0.19")
  })
})
