/**
 * The numbers the 对数、信息量与交叉熵 film shows and says, against the lesson's own arithmetic
 * (src/widgets/math/entropy.ts); the experiments it names, against their titles on the page; and the prediction
 * before the second experiment, kept out of the narration.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB1 } from "@/widgets/math/BitsLab"
import { GOAL_TEXT, LAB_TITLE as LAB2 } from "@/widgets/math/ForecastLab"
import { FLOOR, FORECASTS, RECORD_SHARE, UNIFORM_SCORE, bits, entropy, fBits2, recordScore } from "@/widgets/math/entropy"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const allText = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("对数、信息量与交叉熵 film: what it says is what it shows", () => {
  it("coins: 1/2, 1/4, 1/8 are one, two, three halvings; 1 + 2 = 3", () => {
    expect(FILM_NUMBERS.coins).toEqual([
      { p: 0.5, bits: 1 },
      { p: 0.25, bits: 2 },
      { p: 0.125, bits: 3 },
    ])
    expect(line("coin").caption).toContain("1/2 × 1/2 = 1/4")
    expect(line("coin").caption).toContain("1/8")
    expect(line("halve").caption).toContain("1/2 是 1 次，1/4 是 2 次，1/8 是 3 次")
    expect(line("sum").caption).toContain("1 次 + 2 次 = 3 次")
    expect(line("logword").caption).toContain("log₂ 8 = 3")
    expect(bits(1 / 8)).toBe(3)
  })

  it("a hundred heads: 30 zeros after the point, a hundred halvings", () => {
    expect(FILM_NUMBERS.hundred.zeros).toBe(30)
    expect(FILM_NUMBERS.hundred.bits).toBe(100)
    expect(FILM_NUMBERS.hundred.text).toBe(`0.${"0".repeat(30)}789`)
    expect(line("hundred").caption).toContain("30 个零")
    expect(line("hundred").caption).toContain("就是 100")
  })

  it("information: heads 1 bit, 90% sun 0.15, 10% rain 3.32", () => {
    expect(FILM_NUMBERS.sunBits).toBe("0.15")
    expect(FILM_NUMBERS.rainBits).toBe("3.32")
    expect(line("examples").caption).toContain("1 比特")
    expect(line("examples").caption).toContain("0.15 比特")
    expect(line("examples").caption).toContain("3.32 比特")
  })

  it("entropy: 0.9 × 0.15 + 0.1 × 3.32 ≈ 0.47; half and half 1, four alike 2, always sun 0", () => {
    expect(FILM_NUMBERS.skyEntropy).toBe("0.47")
    expect(line("weigh").caption).toContain("0.9 × 0.15 + 0.1 × 3.32 ≈ 0.47 比特")
    expect([FILM_NUMBERS.half, FILM_NUMBERS.four, FILM_NUMBERS.sure]).toEqual([1, 2, 0])
    expect(line("more").caption).toContain("熵是 1 比特")
    expect(line("more").caption).toContain("是 2 比特")
    expect(line("more").caption).toContain("一定晴，是 0")
  })

  it("the record and the film's forecaster: 9, 5, 6 days; 2, 1, 2 bits a day; 1.75 on average", () => {
    expect(FILM_NUMBERS.record).toEqual({ sun: 9, cloud: 5, rain: 6 })
    expect(line("record").caption).toContain("9 天晴，5 天多云，6 天雨")
    expect(FILM_NUMBERS.filmForecast).toEqual([0.25, 0.5, 0.25])
    expect(line("report").caption).toContain("多云 1/2，晴和雨各 1/4")
    expect(FILM_NUMBERS.filmDayBits).toEqual([2, 1, 2])
    expect(line("perday").caption).toContain("多云天 1 比特，晴天和雨天 2 比特")
    expect((9 * 2 + 5 * 1 + 6 * 2) / 20).toBe(1.75)
    expect(FILM_NUMBERS.filmScore).toBe("1.75")
    expect(line("avg14").caption).toContain("1.75 比特")
  })

  it("the record's shares bring it down to its entropy, 1.54; rain at 0 makes it infinite", () => {
    expect(FILM_NUMBERS.shares).toEqual([0.45, 0.25, 0.3])
    expect(line("best").caption).toContain("晴 45%，多云 25%，雨 30%")
    expect(FILM_NUMBERS.floor).toBe("1.54")
    expect(fBits2(entropy(FILM_NUMBERS.shares))).toBe("1.54")
    expect(line("best").caption).toContain("1.54")
    // the film never hands over the lab's second goal: its shares are not the lab record's 12 : 5 : 3
    expect(FILM_NUMBERS.shares).not.toEqual(RECORD_SHARE)
    for (const id of ["record", "best"]) expect(`${line(id).text}${line(id).caption ?? ""}`).not.toMatch(/60%|六成|15%|一成半|十二天|12 天|三天雨/)
    expect(FILM_NUMBERS.noRain.q[2]).toBe(0)
    expect(FILM_NUMBERS.noRain.score).toBe(Infinity)
    expect(line("zero").text).toContain("无穷大")
  })

  it("names the experiments and the goals the way the page does", () => {
    expect(LAB1).toBe("两件事都发生")
    expect(LAB2).toBe("给预报打分")
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo2").text).toContain(LAB2)
    expect(line("todo2").caption).toContain("比三种各 1/3 好")
    expect(GOAL_TEXT.beat).toContain("比三种各 1/3 好")
    expect(line("todo2").text).toContain("贴着下限")
    expect(GOAL_TEXT.near).toContain("贴着下限")
    expect(line("todo2").text).toContain("分数反而变高")
    expect(GOAL_TEXT.sure).toContain("分数反而变高")
  })

  it("keeps the prediction off the soundtrack: neither 90% sun as a forecast nor the third-each score", () => {
    // the prediction asks whether 90% / 5% / 5% beats a third each; the film says neither score
    expect(fBits2(UNIFORM_SCORE)).toBe("1.58")
    expect(allText).not.toMatch(/1\.58|一点五八|1\.82|一点八二|(?<!\d)5%|百分之五/)
    // 90% appears only as the opening forecast for tomorrow, never as a forecast scored on the record
    expect(fBits2(recordScore(FORECASTS.sure))).toBe("1.82")
    expect(FLOOR).toBeLessThan(UNIFORM_SCORE)
  })

  it("the poster is the scored record with cross-entropy named", () => {
    expect(film.poster).toBeGreaterThan(b.ceWord)
    expect(film.poster).toBeLessThan(b.byRecord)
  })
})
