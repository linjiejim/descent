/**
 * The numbers the 瓶颈与注意力的由来 film shows and says, against the lesson's own trained models
 * (src/widgets/representations/seq2seq-data.ts): every digit string, accuracy and weight on screen is read from the
 * runs, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { BottleneckLab, LAB_TITLE, LENGTH_LABEL, SIZE_LABEL } from "@/widgets/representations/BottleneckLab"
import { ATT } from "@/widgets/representations/Seq2SeqNum"
import { CHANCE, GOOD, MODE_LABEL, run } from "@/widgets/representations/seq2seq"
import { FILM_NUMBERS, cfgAt, film } from "./Film"
import script from "./film.json"

void BottleneckLab
const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const pct = (v: number) => `${Math.round(v * 100)}%`

describe("瓶颈与注意力的由来 film: what it says is what it shows", () => {
  it("vector 8: 2 and 4 digits almost all right, 6 digits 27%, guessing 10%", () => {
    expect(FILM_NUMBERS.vec8.two).toBe(1)
    expect(FILM_NUMBERS.vec8.four).toBeGreaterThan(0.98)
    expect(pct(FILM_NUMBERS.vec8.six)).toBe("27%")
    expect(line("eight").caption).toContain("27%")
    expect(line("eight").caption).toContain("10%")
    expect(line("eight").caption).toContain("从 0 到 9 等概率猜")
    expect(FILM_NUMBERS.chance).toBe(CHANCE)
  })

  it("vector 32: 6 digits at the bar (95.5%), 16 digits 19.5%", () => {
    expect(FILM_NUMBERS.vec32.six).toBeGreaterThanOrEqual(GOOD)
    expect((FILM_NUMBERS.vec32.six * 100).toFixed(1)).toBe("95.5")
    expect((FILM_NUMBERS.vec32.sixteen * 100).toFixed(1)).toBe("19.5")
    expect(line("wider").caption).toContain("32 个数")
    expect(line("wider").caption).toContain("95.5%")
    expect(line("wider").caption).toContain("19.5%")
  })

  it("look-back, vector 8, 16 digits: all 2000 strings right; vector 4: 13%", () => {
    expect(FILM_NUMBERS.look8.sixteen).toBe(1)
    expect(FILM_NUMBERS.look8.exact).toBe(1)
    expect(FILM_NUMBERS.tests).toBe(2000)
    expect(line("result").caption).toContain("2000 条")
    expect(pct(FILM_NUMBERS.look4.sixteen)).toBe("13%")
    expect(line("cost").caption).toContain("13%")
  })

  it("the weights on screen: third position 0.58, the neighbours hold most of the rest, they sum to 1", () => {
    const row = FILM_NUMBERS.row
    expect(row[2]).toBe(0.58)
    expect(line("real").caption).toContain("0.58")
    expect(Math.max(...row)).toBe(row[2])
    expect((row[1] + row[3]) / (1 - row[2])).toBeGreaterThan(0.5)
    expect(FILM_NUMBERS.rowSum.toFixed(2)).toBe("1.00")
    expect(ATT).toEqual({ d: 8, n: 8, example: 0, row: 2 })
  })

  it("the pipeline shows the settings the narration names at those moments", () => {
    expect(cfgAt(b.vec8 + 0.2, b)).toMatchObject({ d: 8, n: 2, mode: "plain" })
    expect(cfgAt(b.fine + 0.2, b)).toMatchObject({ d: 8, n: 4 })
    expect(cfgAt(b.six + 0.2, b)).toMatchObject({ d: 8, n: 6 })
    expect(cfgAt(b.vec32 + 0.2, b)).toMatchObject({ d: 32, n: 6 })
    expect(cfgAt(b.sixteenDigits + 0.2, b)).toMatchObject({ d: 32, n: 16 })
    expect(cfgAt(b.fix + 0.2, b)).toMatchObject({ d: 8, n: 8, mode: "attn" })
    expect(cfgAt(b.sixteenAgain + 0.2, b)).toMatchObject({ d: 8, n: 16, mode: "attn" })
    expect(cfgAt(b.four + 0.2, b)).toMatchObject({ d: 4, n: 16, mode: "attn" })
    // the six-digit string at vector 8 is mostly wrong on screen, at vector 32 it is not all right either
    const e = run(8, 6, "plain").examples[0]
    expect(e.output.filter((v, i) => v === e.input[i]).length).toBeLessThan(6)
  })

  it("the narration's numbers and names: 16 numbers, 5 and 50 words, 2014, and the page's own names", () => {
    expect(line("fixed").caption).toContain("5 个位置")
    expect(line("fixed").caption).toContain("50 个位置")
    expect(line("fixed").caption).toContain("16 个数")
    expect(line("cho").caption).toContain("2014")
    expect(line("paperRes").caption).toContain("50 个词")
    expect(line("todo1").text).toContain(LAB_TITLE)
    expect(SIZE_LABEL).toContain("向量大小")
    expect(LENGTH_LABEL).toContain("句子长度")
    expect(MODE_LABEL.plain).toBe("只给最后一个向量")
    expect(MODE_LABEL.attn).toContain("回看")
    expect(line("todo2").text).toContain("向量大小")
    expect(line("todo2").text).toContain("句子长度")
    expect(line("todo2").text).toContain("解码器能看到什么")
    expect(line("todo3").text).toContain("两个小目标")
  })

  it("keeps the prediction's cell (vector 16, 4 to 8 digits) off the film's numbers", () => {
    const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")
    expect(all).not.toMatch(/51|99\.5|百分之五十一|一半|十六个数.{0,6}八个数字/)
  })

  it("the poster shows the vector as the thing handed over", () => {
    expect(film.poster).toBeGreaterThan(b.neckWord)
    expect(film.poster).toBeLessThan(b.cho)
  })
})
