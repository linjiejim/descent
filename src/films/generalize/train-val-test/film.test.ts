/**
 * The numbers the 怎么算学会了 film shows and says, against the lesson's own data and models
 * (src/widgets/generalize/tvt.ts, tvt-alarm.ts): the film draws every dot, region and bar from them, and these are
 * the moments the narration names. Also: what the film names on the page is what the page says, and the film does
 * not give away the prediction's answer.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as ALARM_TITLE } from "@/widgets/generalize/AlarmLab"
import { LAB_TITLE as LEAK_TITLE, SEEN_SWITCH, SPLIT_LABELS, TEST_BUTTON } from "@/widgets/generalize/LeakLab"
import { HONEST, REPORT, ROWS, SPLITS, logits, trainModel, truth } from "@/widgets/generalize/tvt"
import { pct, pct0 } from "@/widgets/generalize/tvt-format"
import { TRIPLE, film, filmNumbers } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text + ("caption" in l && l.caption ? l.caption : "")).join("")

describe("怎么算学会了 film: what it says is what it shows", () => {
  const n = filmNumbers()

  it("the classifier it opens with gets every training row right (一个都没分错)", () => {
    expect(n.reportTrain).toBe(1)
    expect(line("hook").text).toContain("一个都没分错")
    // the circled rows (less likely kind where they sit) are all classified as their own kind: 照样判对
    expect(n.noisy).toBeGreaterThan(5)
    expect(n.noisyRight).toBe(n.noisy)
  })

  it("「常常被分进不同的几份」: three rows shuffled into 6 : 2 : 2 parts land in one part only 23% of the time", () => {
    const same = 0.6 ** 3 + 0.2 ** 3 + 0.2 ** 3
    expect(same).toBeCloseTo(0.232, 3)
    // in this shuffle
    const split = SPLITS[REPORT.mode]
    const part = (i: number) => (split.train.includes(i) ? 0 : split.val.includes(i) ? 1 : 2)
    let together = 0
    for (let item = 0; item < 150; item++) {
      const ps = ROWS.map((r, i) => (r.item === item ? part(i) : -1)).filter((p) => p >= 0)
      if (new Set(ps).size === 1) together++
    }
    expect(together / 150).toBeLessThan(0.35)
    expect(line("scatter").text).toContain("常常")
  })

  it("the table is the report's split: 270, 90 and 90 rows", () => {
    expect(n.blocks).toEqual({ train: 270, val: 90, test: 90 })
  })

  it("coin flips: the best of a hundred gets 67% on validation and 48% on the test set", () => {
    expect(n.coin.n).toBe(100)
    expect(line("coin").text).toContain("一百个分类器")
    expect(pct0(n.coin.best)).toBe("67%")
    expect(line("coin").caption).toContain("67%")
    expect(line("coin").text).toContain("这一次")
    expect(pct0(n.coin.test)).toBe("48%")
    expect(line("drop").caption).toContain("48%")
  })

  it("parts: 5% defective, and never raising an alarm is 95% accurate", () => {
    expect(n.parts.bad / n.parts.n).toBe(0.05)
    expect(line("rare").caption).toContain("5%")
    expect(pct0(n.parts.allGood)).toBe("95%")
    expect(line("lazy").caption).toContain("95%")
  })

  it("the report's numbers stay on the page: the film names the report but gives neither 97.8% nor 79%", () => {
    expect(pct(n.reportVal)).toBe("97.8%")
    expect(pct0(n.reportFresh)).toBe("79%")
    expect(all).not.toMatch(/97|九十七|79|七十九/)
    expect(line("report").text).toContain("那份报告")
    expect(n.reportRadius).toBe(REPORT.radius)
  })

  it("the magnified sample: two rows in training, one in validation, the less likely kind where it sits, and the report gets the validation row right", () => {
    const split = SPLITS[REPORT.mode]
    expect(TRIPLE.rows.length).toBe(3)
    expect(TRIPLE.train.every((i) => split.train.includes(i))).toBe(true)
    expect(split.val.includes(TRIPLE.val)).toBe(true)
    const r = ROWS[TRIPLE.val]
    expect((truth(r.x[0], r.x[1]) > 0.5 ? 1 : 0) !== r.y).toBe(true)
    // 白送: the report's classifier gives the validation row its own kind
    expect(n.triple.predicted).toEqual(n.triple.kinds)
    // while a classifier trained with the sample kept out of training does not (the honest pick, on the plain point)
    const honest = trainModel(HONEST.mode, HONEST.radius)
    expect(logits(honest, [r.x])[0] > 0 ? 1 : 0).not.toBe(r.y)
  })

  it("names the experiments, the button and the steps as the page does", () => {
    expect(LEAK_TITLE).toBe("一份好得可疑的报告")
    expect(line("todo1").text).toContain("诊断那份报告")
    expect(line("todo1").text).toContain(SEEN_SWITCH)
    expect(line("todo1b").text).toContain(SPLIT_LABELS.item)
    expect(line("todo1c").text).toContain(TEST_BUTTON)
    expect(ALARM_TITLE).toContain("抓次品")
    expect(ALARM_TITLE).toContain("别只看准确率")
    expect(line("todo2").text).toContain("抓次品")
    expect(line("todo2").text).toContain("别只看准确率")
    expect(line("todo2").caption).toContain("80%")
    expect(line("todo2").caption).toContain("30%")
  })

  it("does not answer the prediction: no honest radius, nothing about which radius wins once the split is fixed", () => {
    expect(all).not.toMatch(/0\.6|零点六/)
    expect(all).not.toContain("排名")
  })

  it("the poster is the magnified sample, once the model has it memorised", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.gift)
    expect(film.poster).toBeLessThan(b.prep)
  })
})
