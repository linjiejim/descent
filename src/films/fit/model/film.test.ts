/**
 * The numbers the 「模型就是带旋钮的函数」 film shows and says, against the lesson's own data and runs
 * (src/widgets/fit/model.ts, descent.ts): the film draws every point, line and knob from the same functions, and
 * these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { N } from "@/widgets/fit/descent"
import { f3 } from "@/widgets/fit/format"
import { CURVE_GAP, DATASETS, LEARN, LEARNED, PROBE_X, RUNS, START, predict } from "@/widgets/fit/model"
import { modelValue } from "@/widgets/fit/ModelNumbers"
import { FIELD_COUNT, FILM_NUMBERS, HOLD, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text).join("")

describe("模型就是带旋钮的函数 film: the numbers on screen are the lesson's", () => {
  it("twelve points, the same as the experiments'", () => {
    expect(N).toBe(12)
    expect(FILM_NUMBERS.n).toBe(12)
    expect(line("points").text).toContain("十二个点")
    expect(line("points").caption).toContain("12 个点")
  })

  it("chapter 1: x = 2 on the line w = 1, b = 1 gives 3", () => {
    expect(FILM_NUMBERS.probeX).toBe(PROBE_X)
    expect(FILM_NUMBERS.l0).toEqual({ w: 1, b: 1 })
    expect(FILM_NUMBERS.l0Pred).toBe(3)
    expect(line("func").text).toContain("x 是二")
    expect(line("func").caption).toContain("x 是 2")
  })

  it("chapter 2: x one bigger, the prediction w bigger; b is the prediction at x = 0; three lines, three predictions at x = 2", () => {
    const l = FILM_NUMBERS.l0
    expect(predict(l, 3) - predict(l, 2)).toBe(l.w)
    expect(predict(START, 0)).toBe(START.b)
    expect(FILM_NUMBERS.ghostPreds).toEqual([3, 5, 1.5])
    expect(line("turnw").caption).toContain("x 增加 1，预测就变化 w")
    expect(line("diff").caption).toContain("比如 2，这三条线的预测都不一样")
    expect(line("turnb").caption).toContain("b 就是 x = 0 时的预测")
    // chapter 2 ends where learning starts: A
    expect(FILM_NUMBERS.start).toEqual({ w: -1, b: 3.5 })
  })

  it("chapter 3: learning takes w from −1 to 1.47 and b from 3.5 to 0.56 (the engine's 200 steps)", () => {
    expect(RUNS.main[0]).toEqual(START)
    expect(FILM_NUMBERS.steps).toBe(LEARN.steps)
    expect(FILM_NUMBERS.mainW).toBe("1.47")
    expect(FILM_NUMBERS.mainB).toBe("0.56")
    expect(line("values").text).toBe("w 从负一，变成了一点四七；b 从三点五，变成了零点五六。")
    expect(line("values").caption).toBe("w 从 −1，变成了 1.47；b 从 3.5，变成了 0.56。")
    expect(line("two").caption).toContain("1.47，和 0.56")
    // the lesson's text quotes the same two numbers to three decimals
    expect(Number(modelValue("learnedW")).toFixed(2)).toBe("1.47")
    expect(Number(modelValue("learnedB")).toFixed(2)).toBe("0.56")
  })

  it("chapter 4: the points sloping down learn other numbers, w negative", () => {
    expect(LEARNED.down.w).toBeLessThan(0)
    expect(FILM_NUMBERS.downW).toBe("-1.27")
    expect(line("down").text).toContain("w 是负的")
  })

  it("chapter 4: GPT-3, 175 billion parameters (Brown et al. 2020); the field of knobs says it is not to scale", () => {
    expect(line("gpt").text).toContain("二〇二〇年的 GPT-3，有一千七百五十亿个可训练的参数")
    expect(line("gpt").caption).toContain("2020 年的 GPT-3，有 1750 亿个可训练的参数")
    expect(175e9).toBe(1750 * 1e8)
    expect(FIELD_COUNT).toBeLessThan(1000)
  })

  it("chapter 5: on the curved points every line has a point at least 1.55 off; the lines the film tries are worse", () => {
    expect(CURVE_GAP.gap).toBeGreaterThanOrEqual(1.55)
    expect(FILM_NUMBERS.curveGap).toBe("1.55")
    expect(f3(FILM_NUMBERS.minimaxWorst)).toBe(f3(CURVE_GAP.gap))
    for (const g of FILM_NUMBERS.wanderWorst) expect(g).toBeGreaterThan(CURVE_GAP.gap)
    expect(line("gap").text).toContain("一点五五以上")
    expect(line("gap").caption).toContain("1.55 以上")
    expect(DATASETS.curve.ys.length).toBe(12)
  })

  it("the prediction is left to the experiment: the film never says what taking the points away does", () => {
    // the 拿走 question is the second experiment's <Predict>; the film only names the switch, at the very end
    const said = script.lines.filter((l) => /拿走/.test(l.text)).map((l) => l.id)
    expect(said).toEqual(["todo2"])
    expect(all).not.toMatch(/照样给出|一模一样|用不到这些点|不需要这些点|预测不变|回到起点/)
  })

  it("after the points change, the line stands at start A (step 0) before it learns again", () => {
    const b = film.timing.beats
    expect(HOLD).toBeGreaterThanOrEqual(0.8)
    // the run starts later than the narration's 「再学一遍」 / 「再学」 and still ends before w and b are named
    expect(b.again + HOLD).toBeLessThan(b.wNeg - 1)
    expect(b.turnsAgain + HOLD).toBeLessThan(b.miss - 1)
  })

  it("chapter 5's last two lines: a stated limit, then the range of the data", () => {
    expect(line("outside").text).toContain("超出见过的范围")
    expect(line("outside").text).toContain("准不准要靠新数据核对")
  })

  it("one word, one meaning: 点 is a data point (never a click), 规则 only the misconception", () => {
    expect(all).not.toMatch(/点击|点开|点一下|一点点|按一下点/)
    const rules = script.lines.filter((l) => /规则/.test(l.text)).map((l) => l.id)
    expect(rules).toEqual(["myth", "look"])
  })

  it("the closing card names the two experiments by their titles and the button by its label", () => {
    expect(line("todo1").text).toContain("拧两个旋钮")
    expect(line("todo2").text).toContain("让机器自己拧")
    expect(line("todo2").text).toContain("开始学习")
  })

  it("the poster is chapter 2's three predictions at x = 2", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.diffPred)
    expect(film.poster).toBeLessThan(b.paramWord)
  })
})
