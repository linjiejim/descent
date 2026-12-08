/**
 * The numbers the 过拟合 film shows and says, against the lesson's data and fits (src/widgets/generalize/overfit.ts):
 * the film draws every point, curve and loss from them, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { BASE_N, GD, GD_CURVE, GD_MARKS, GOALS, MAX_DEGREE, NEW_X, SWEEP, ZERO, fitOf } from "@/widgets/generalize/overfit"
import { overfitValue } from "@/widgets/generalize/OverfitNumbers"
import { DEMO_DEGREES, FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("过拟合 film: the numbers on screen are the experiments'", () => {
  it("twelve points, sixty new ones; the 11th degree through all twelve, training loss 0, new data 8.83", () => {
    expect(FILM_NUMBERS.n).toBe(12)
    expect(FILM_NUMBERS.nNew).toBe(NEW_X.length)
    expect(FILM_NUMBERS.nNew).toBe(60)
    expect(line("hook").caption).toContain("12 个点")
    expect(line("newpts").caption).toContain("60 个新的点")
    expect(SWEEP.memorized.train).toBeLessThanOrEqual(ZERO)
    expect(FILM_NUMBERS.memorizedTrain).toBe("0")
    expect(line("thread").caption).toContain("训练损失是 0")
    expect(FILM_NUMBERS.memorizedTest).toBe("8.83")
    expect(line("newpts").caption).toContain("8.83")
  })

  it("11 阶有 12 个系数, and they go through these twelve points", () => {
    expect(FILM_NUMBERS.coefficients).toBe(MAX_DEGREE + 1)
    expect(line("coef").caption).toContain("11 阶有 12 个系数")
  })

  it("训练损失一路往下, to exactly 0 at the 11th degree", () => {
    const train = FILM_NUMBERS.trainByDegree
    for (let d = 1; d < train.length; d++) expect(train[d]).toBeLessThanOrEqual(train[d - 1])
    expect(train[MAX_DEGREE]).toBeLessThanOrEqual(ZERO)
    expect(line("down").caption).toContain("11 阶正好是 0")
  })

  it("新数据上的损失先降后升: lowest at the 3rd degree, 0.104; the 11th is 85 times that", () => {
    const test = FILM_NUMBERS.testByDegree
    const min = test.indexOf(Math.min(...test))
    expect(min).toBe(3)
    for (let d = 1; d <= min; d++) expect(test[d]).toBeLessThan(test[d - 1])
    for (let d = min + 1; d < test.length; d++) expect(test[d]).toBeGreaterThan(test[d - 1])
    expect(FILM_NUMBERS.bestDegree).toBe(3)
    expect(FILM_NUMBERS.bestTest).toBe("0.104")
    expect(FILM_NUMBERS.times).toBe("85")
    expect(line("ushape").caption).toContain("3 阶最低，0.104")
    expect(line("ushape").caption).toContain("85 倍")
    // 挑中十一阶: the lowest training loss is the 11th degree's
    expect(FILM_NUMBERS.trainByDegree.indexOf(Math.min(...FILM_NUMBERS.trainByDegree))).toBe(MAX_DEGREE)
  })

  it("the straight line is worse than the best on both losses (欠拟合)", () => {
    expect(SWEEP.line.train).toBeGreaterThan(3 * SWEEP.best.train)
    expect(SWEEP.line.test).toBeGreaterThan(2 * SWEEP.best.test)
  })

  it("练得越久: training loss falls all the way; new data lowest at step 8 (0.091), 8.69 at 100 万 steps", () => {
    for (let i = 1; i < GD_CURVE.length; i++) expect(GD_CURVE[i].train).toBeLessThan(GD_CURVE[i - 1].train)
    expect(FILM_NUMBERS.gdBestSteps).toBe(8)
    expect(FILM_NUMBERS.gdBestTest).toBe("0.091")
    expect(FILM_NUMBERS.gdEndSteps).toBe("100 万")
    expect(FILM_NUMBERS.gdEndTest).toBe("8.69")
    expect(line("timeU").caption).toContain("第 8 步最低，0.091")
    expect(line("timeU").caption).toContain("100 万步，涨到 8.69")
    expect(GD.degree).toBe(MAX_DEGREE)
    expect(GD.n).toBe(BASE_N)
    // 已经回升: by the end the new-data loss is far above its lowest
    expect(GD_MARKS.end.test).toBeGreaterThan(50 * GD_MARKS.best.test)
  })

  it("the closing card names the page's goals", () => {
    expect(FILM_NUMBERS.bar).toBe("0.13")
    expect(FILM_NUMBERS.bar).toBe(overfitValue("bar"))
    expect(line("todo2").caption).toContain("0.13 以下")
    expect(line("todo2").caption).toContain("只用 12 个点")
    expect(GOALS.more.degree).toBe(11)
    expect(line("todo2").caption).toContain("11 阶不许动")
  })

  it("the closing card's example thumbnail clears neither of the first two goals", () => {
    for (const d of DEMO_DEGREES) {
      const f = fitOf(d, GOALS.memorize.n)
      expect(f.train).toBeGreaterThan(1e-6)
      expect(f.test).toBeGreaterThan(GOALS.good.bar)
    }
  })

  it("does not give away the prediction: nothing about more training points, or 96 of them", () => {
    const all = script.lines.map((l) => l.text + ("caption" in l ? l.caption : "")).join("")
    for (const w of ["九十六", "96", "更多数据", "数据多", "点多了", "加训练点"]) expect(all).not.toContain(w)
    // the only training set the film shows is the twelve points
    expect(fitOf(MAX_DEGREE, 96).test).toBeLessThan(FILM_NUMBERS.testByDegree[MAX_DEGREE])
  })

  it("the poster is chapter 1's picture: the curve through every point, 0 beside 8.83", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.big)
    expect(film.poster).toBeLessThan(b.recipe)
  })
})
