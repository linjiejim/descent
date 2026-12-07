/**
 * The numbers the 损失 film shows and says, against the lesson's own data and experiments (src/widgets/fit/loss.ts,
 * descent.ts): the film draws every line, error, square and contour from the same functions, and these are the ones
 * the narration names.
 */
import { describe, expect, it } from "vitest"
import { BEST, N } from "@/widgets/fit/descent"
import { FLAT, LOSS_GOALS, MIN_SQUARE, OUTLIER, filmOutlier, meanError, meanSqError } from "@/widgets/fit/loss"
import { lossValue } from "@/widgets/fit/LossNumbers"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("损失 film: the numbers on screen are the lesson's", () => {
  it("twelve points, twelve errors; the other eleven", () => {
    expect(N).toBe(12)
    expect(FILM_NUMBERS.n).toBe(12)
    expect(FILM_NUMBERS.others).toBe(11)
    expect(line("sign").text).toContain("十二个点")
    expect(line("sign").caption).toContain("12 个误差")
    expect(line("one").caption).toContain("12 个误差")
    expect(line("huge").caption).toContain("另外 11 个点")
    expect(line("absless").caption).toContain("另外 11 个点")
  })

  it("the flat line at the points' mean height: obviously wrong, its errors average exactly zero", () => {
    expect(FLAT.w).toBe(0)
    expect(FILM_NUMBERS.flatMean).toBe("0.000")
    expect(Math.abs(meanError(FLAT.w, FLAT.b))).toBeLessThan(1e-12)
    expect(meanSqError(FLAT.w, FLAT.b)).toBeGreaterThan(20 * MIN_SQUARE)
    expect(line("flat").text).toContain("正好是零")
    // the line chapters 1–3 use is not already at zero: there is something to cancel
    expect(Math.abs(Number(FILM_NUMBERS.lcMean.replace("−", "-")))).toBeGreaterThan(0.1)
  })

  it("a doubled error, a squared error four times as big; an absolute value only twice", () => {
    expect(2 ** 2).toBe(4 * 1 ** 2)
    expect(line("big").text).toContain("两倍，平方就变成四倍")
    expect(line("onebig").caption).toContain("误差是 2 的一个点，抵得上误差是 1 的四个点")
    expect(line("mae").text).toContain("只变成两倍")
  })

  it("the bottom's mean squared error is 0.059, the experiment's 0.05942 to three decimals", () => {
    expect(FILM_NUMBERS.bottom).toBe("0.059")
    expect(lossValue("minSquare3")).toBe("0.059")
    expect(lossValue("minSquare")).toBe("0.05942")
    expect(line("notzero").caption).toContain("0.059")
    expect(line("notzero").text).toContain("零点零五九")
  })

  it("the far point: its square over thirteen times the other eleven's, its absolute value 1.3 times", () => {
    const o = filmOutlier()
    expect(o.squareShare).toBeGreaterThan(13)
    expect(o.squareShare).toBeLessThan(14)
    expect(FILM_NUMBERS.squareShareText).toBe("13 倍多")
    expect(line("huge").caption).toContain("13 倍多")
    expect(line("huge").text).toContain("十三倍多")
    expect(FILM_NUMBERS.absShare).toBe("1.3")
    expect(line("absless").caption).toContain("1.3 倍")
    expect(line("absless").text).toContain("一点三倍")
    // 往上拉: the refitted line is higher across the whole range of x
    for (const x of [0, 1.5, 3.2]) expect(o.pulled.w * x + o.pulled.b).toBeGreaterThan(BEST.w * x + BEST.b)
  })

  it("the film's far point is not the experiment's, and moves the other way: the prediction stays unanswered", () => {
    expect(FILM_NUMBERS.outlier.index).not.toBe(OUTLIER.index)
    expect(FILM_NUMBERS.outlier.rise).toBeGreaterThan(0)
    // the narration says nothing about where the absolute-error line goes when the point moves
    for (const l of script.lines) expect(l.text).not.toMatch(/停住|停下|不再动|一动不动|拉不动/)
  })

  it("the closing card names the experiment's goals with its numbers", () => {
    expect(LOSS_GOALS.rough).toBe(0.5)
    expect(lossValue("bottomBar")).toBe("0.0644")
    expect(line("todo1").text).toContain("换成直接平均")
    expect(line("todo2").text).toContain("最右边的点往下挪远")
  })

  it("what to watch is named per experiment, and 点 means a data point throughout", () => {
    const w = line("watch").text
    expect(w).toContain("第一个盯住损失的读数")
    expect(w).toContain("你在地形图上的位置")
    expect(w).toContain("第二个盯住两条直线的斜率")
    // the map's dot is never called 点 in the narration: only the data's points are
    for (const l of script.lines) expect(l.text).not.toMatch(/地形图上(的|那个)?点/)
  })

  it("the poster is the squares on the errors, before they fly off", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.areaWord)
    expect(film.poster).toBeLessThan(b.avgArea)
  })
})
