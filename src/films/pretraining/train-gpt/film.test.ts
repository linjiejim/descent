import { describe, expect, it } from "vitest"
import numbers from "@/widgets/pretraining/train-gpt-numbers.json"
import { CHECKPOINTS, COMMON_CHARS, PROBE_SAMPLES, TOP_CHARS } from "@/widgets/pretraining/train-gpt-core"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const text = script.lines.map((l) => l.text).join("")

describe("the film of pretraining/train-gpt says the numbers the record has", () => {
  it("the counts", () => {
    expect(FILM_NUMBERS.params).toBe(35936)
    expect(text).toContain("三万五千九百三十六个参数")
    expect(TOP_CHARS).toBe(300)
    expect(text).toContain("五言绝句和五言律诗")
    expect(text).toContain("前三百名")
    expect(COMMON_CHARS).toBe(50)
    expect(text).toContain("训练联句里最常用的五十个汉字")
    expect(FILM_NUMBERS.couplets).toBe(1015)
    expect(text).toContain("一千零一十五联")
    expect(FILM_NUMBERS.vocab).toBe(303)
    expect(text).toContain("三百零三种")
    expect(FILM_NUMBERS.held).toBe(101)
    expect(text).toContain("一百零一个完整的联句")
    expect(FILM_NUMBERS.batch).toBe(8)
    expect(text).toContain("抽八段")
    expect(numbers.chance.toFixed(1)).toBe("5.7")
    expect(text).toContain("约五点七")
    expect(PROBE_SAMPLES).toBe(50)
    expect(text).toContain("试写五十次")
    expect(CHECKPOINTS.length).toBe(13)
    expect(FILM_NUMBERS.read).toBe(614400)
    expect(text).toContain("六十一万多个")
  })

  it("the first writing really has no comma or full stop", () => {
    expect(FILM_NUMBERS.firstHasMarks).toBe(false)
  })

  it("does not say which of the four readings comes first: that is the reader's bet", () => {
    for (const phrase of ["最先", "先学会", "先像样", "常见字最"]) expect(text).not.toContain(phrase)
  })
})
