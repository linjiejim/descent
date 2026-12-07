/**
 * The numbers the 正则化与容量 film shows and says, against the lesson's model (src/widgets/generalize/
 * regularization.ts): the film draws every curve and number from the same data and fits, and these are the ones the
 * narration names. Also: the film doesn't answer the lesson's two predictions.
 */
import { describe, expect, it } from "vitest"
import { DATA_SEEDS, TARGET_FEATURES, curveOf, expectedAt, fitAt, getDesign, twentyDraws, weightsOf, yourData } from "@/widgets/generalize/regularization"
import { biasVarianceCurves, bottomOfU } from "@/widgets/generalize/BiasVarianceLab"
import { TAME_LAMBDA, regValue } from "@/widgets/generalize/RegularizationNumbers"
import { fErr, fNorm } from "@/widgets/generalize/regularizationPlots"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text).join("")
const d = getDesign(20)
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  expect(a.length).toBe(b.length)
  for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(1e-12)
}

describe("正则化与容量 film: the numbers on screen are the model's", () => {
  it("twenty points, twenty draws, three and nineteen features, as the narration says", () => {
    expect(FILM_NUMBERS.points).toBe(20)
    expect(line("data").text).toContain("二十个点")
    expect(FILM_NUMBERS.draws).toBe(DATA_SEEDS.length)
    expect(FILM_NUMBERS.draws).toBe(20)
    expect(line("redraw").text).toContain("换二十次")
    expect(FILM_NUMBERS.smallP).toBe(3)
    expect(line("small").text).toContain("三个特征")
    expect(FILM_NUMBERS.bigP).toBe(19)
    expect(line("big").text).toContain("快到二十")
    expect(line("ucurve").text).toContain("十九个")
  })

  it("the curves it draws are the experiment's fits", () => {
    const draws = twentyDraws()
    same(FILM_NUMBERS.curves.hook, curveOf(weightsOf(d, fitAt(d, FILM_NUMBERS.hookP, yourData(20), 0))))
    draws.forEach((y, i) => {
      same(FILM_NUMBERS.curves.small[i], curveOf(weightsOf(d, fitAt(d, 3, y, 0))))
      same(FILM_NUMBERS.curves.big[i], curveOf(weightsOf(d, fitAt(d, 19, y, 0))))
    })
    // the hook's fit passes through every point (背下来)
    expect(fitAt(d, FILM_NUMBERS.hookP, yourData(20), 0).train).toBeLessThan(1e-9)
    // the column's seven weights are the 7-feature fit's
    same(Float64Array.from(FILM_NUMBERS.columnWeights), weightsOf(d, fitAt(d, 7, yourData(20), 0)))
  })

  it("chapter 2: few features miss together (bias), many spread apart (variance); the split adds up", () => {
    const { small, big, noise } = FILM_NUMBERS
    expect(small.bias2).toBeGreaterThan(5 * small.variance)
    expect(big.variance).toBeGreaterThan(1000 * Math.max(big.bias2, 1e-6))
    for (const e of [small, big]) expect(Math.abs(e.test - (noise + e.bias2 + e.variance))).toBeLessThan(1e-12)
    expect(fErr(small.test)).toBe("0.239")
    expect(fErr(big.test)).toBe("6.648")
    expect(fErr(noise)).toBe(regValue("noiseVar"))
    expect(fErr(small.bias2)).toBe(regValue("smallBias"))
    expect(fErr(small.variance)).toBe(regValue("smallVar"))
  })

  it("「偏差降到零，方差一路变大」 from one feature to nineteen; the test error dips then climbs", () => {
    const e = biasVarianceCurves().filter((x) => x.p <= 19)
    for (let i = 1; i < e.length; i++) expect(e[i].variance).toBeGreaterThan(e[i - 1].variance)
    expect(e[e.length - 1].bias2).toBeLessThan(1e-9)
    const best = bottomOfU()
    expect(best.test).toBeLessThan(e[0].test)
    expect(best.test).toBeLessThan(e[e.length - 1].test)
  })

  it("chapter 3: a stronger coefficient trades variance for bias (关 → 0.01 → 1)", () => {
    const { big, tame, strong } = FILM_NUMBERS
    expect(tame.lambda).toBe(TAME_LAMBDA)
    expect(tame.variance).toBeLessThan(big.variance / 50)
    expect(strong.variance).toBeLessThan(tame.variance)
    expect(strong.bias2).toBeGreaterThan(tame.bias2)
    expect(tame.bias2).toBeGreaterThanOrEqual(big.bias2)
  })

  it("chapter 4: the averaged test error peaks at twenty features and falls again; regularisation flattens it", () => {
    const { peak, far, tamedPeak } = FILM_NUMBERS
    expect(peak.p).toBe(20)
    expect(line("peak").text).toContain("二十个")
    expect(fErr(peak.test)).toBe(regValue("peakAvg"))
    expect(far.p).toBe(400)
    expect(fErr(far.test)).toBe(regValue("farAvg"))
    expect(far.test).toBeLessThan(peak.test / 50)
    expect(tamedPeak).toBeLessThan(bottomOfU().test * 1.1)
    expect(fErr(tamedPeak)).toBe(regValue("peakAvgTamed"))
  })

  it("「特征越多，它越小，曲线越平缓」: your batch at 20, 40 and 400 features; at 40 the other interpolants are longer", () => {
    const [w20, w40, w400] = FILM_NUMBERS.why
    expect([w20.p, w40.p, w400.p]).toEqual([20, 40, 400])
    expect(w20.norm2).toBeGreaterThan(w40.norm2)
    expect(w40.norm2).toBeGreaterThan(w400.norm2)
    for (const w of FILM_NUMBERS.why) expect(w.train).toBeLessThan(1e-9)
    expect(fNorm(w20.norm2)).toBe(regValue("yourPeakNorm"))
    expect(fNorm(w400.norm2)).toBe(regValue("yourFarNorm"))
    for (const o of FILM_NUMBERS.many.others) expect(o).toBeGreaterThan(FILM_NUMBERS.many.best)
    // the dashed ones pass through every point too
    const y = yourData(20)
    for (const m of [FILM_NUMBERS.curves.many.best, ...FILM_NUMBERS.curves.many.others]) {
      d.x.forEach((x, i) => {
        const k = ((x + 1) / 2) * (m.curve.length - 1)
        const j = Math.min(m.curve.length - 2, Math.floor(k))
        // on the drawing grid, between two samples: close to the point, not exact
        expect(Math.abs(m.curve[j] + (m.curve[j + 1] - m.curve[j]) * (k - j) - y[i])).toBeLessThan(0.15)
      })
    }
  })

  it("doesn't answer the predictions: no bottom-of-the-U count, no 13, no 40 points", () => {
    expect(TARGET_FEATURES).toBe(13)
    expect(all).not.toMatch(/八个|十三|四十/)
    expect(all).not.toContain("数据多")
    // and the closing card names the experiments by their titles on the page
    expect(line("todo1").text).toContain("换二十批数据")
    expect(line("todo2").text).toContain("一直加大")
  })

  it("the averaged numbers on screen are the first experiment's (fixed x, noise only)", () => {
    expect(expectedAt(d, 3, 0).test).toBe(FILM_NUMBERS.small.test)
    expect(expectedAt(d, 19, 0).test).toBe(FILM_NUMBERS.big.test)
  })

  it("the poster is the chart with 双下降 named", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.ddWord)
    expect(film.poster).toBeLessThan(b.why - 0.5)
  })
})
