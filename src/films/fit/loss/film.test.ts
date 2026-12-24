/**
 * The numbers the 损失 film shows and says, against the lesson's own data and experiments (src/widgets/fit/loss.ts,
 * descent.ts): the film draws every line, error, square and contour from the same functions, and these are the ones
 * the narration names.
 */
import { describe, expect, it } from "vitest"
import { BEST, N } from "@/widgets/fit/descent"
import { FLAT, MIN_SQUARE, filmOutlier, meanError, meanSqError } from "@/widgets/fit/loss"
import { lossValue } from "@/widgets/fit/LossNumbers"
import { CARD_WAY, FILM_NUMBERS, film } from "./Film"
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

  it("the narration leaves the experiments' answers to the reader", () => {
    expect(FILM_NUMBERS.outlier.rise).toBeGreaterThan(0)
    // nothing about where the absolute-error line goes when a point moves, or which of two lines a judge picks
    for (const l of script.lines) expect(l.text).not.toMatch(/停住|停下|不再动|一动不动|拉不动|改判/)
    // the closing card's path stops well short of the bottom
    const last = CARD_WAY[CARD_WAY.length - 1]
    expect(meanSqError(last.w, last.b)).toBeGreaterThan(3 * MIN_SQUARE)
    for (let i = 1; i < CARD_WAY.length; i++) expect(meanSqError(CARD_WAY[i].w, CARD_WAY[i].b)).toBeLessThan(meanSqError(CARD_WAY[i - 1].w, CARD_WAY[i - 1].b))
  })

  it("the closing card and the narration name the page's two experiments and their controls", () => {
    expect(line("todo1").text).toContain("两条线")
    expect(line("todo1").text).toContain("错得少")
    expect(line("todo1").text).toContain("换个裁判")
    expect(line("todo1").text).toContain("把远点挪一挪")
    expect(line("todo2").text).toContain("两个旋钮和一个损失")
  })

  it("what to watch is named per experiment, and 点 means a data point throughout", () => {
    const w = line("watch").text
    expect(w).toContain("第一个盯住每条线上最大的那个正方形")
    expect(w).toContain("第二个盯住损失的读数")
    expect(w).toContain("走过的路")
    // the map's dot is never called 点 in the narration: only the data's points are
    for (const l of script.lines) expect(l.text).not.toMatch(/地形图上(的|那个)?点/)
  })

  it("the poster is the squares on the errors, before they fly off", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.areaWord)
    expect(film.poster).toBeLessThan(b.avgArea)
  })
})
