/**
 * The numbers the 全课地图 film says and shows, against the catalogue and the lesson's own map
 * (src/widgets/start/map.ts), the engine and the fit lesson's data; and the one thing it must not say: where
 * Agent's chapter leads back to, which the prediction before the experiment asks.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { MY_MODEL_STAGES } from "@/lab"
import { ALL_BACK_LABEL, LAB_TITLE } from "@/widgets/start/CourseMapLab"
import { MATH_CHECK } from "@/widgets/start/math-check"
import { MAIN_STAGES, MY_MODEL_STAGE_IDS, SHAPE, mapChapter, upstream } from "@/widgets/start/map"
import { STARTS, lossAt } from "@/widgets/fit/descent"
import { fLoss } from "@/widgets/fit/format"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const NUMERALS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"]

describe("全课地图 film: what it says is what it shows", () => {
  it("120 lessons, 25 chapters, the prologue and the maths, then eight stages", () => {
    expect(FILM_NUMBERS.lessons).toBe(120)
    expect(FILM_NUMBERS.chapters).toBe(25)
    expect(FILM_NUMBERS.stages).toBe(8)
    expect(line("shape").caption).toContain(`全课 ${SHAPE.lessons} 节，分成 ${SHAPE.chapters} 章`)
    expect(line("shape").text).toContain(`${NUMERALS[SHAPE.stages]}个阶段`)
    expect(line("shape").text).toContain("序章和数学补给")
  })

  it("most lessons run about ten minutes: 110 of 120 in the catalogue", () => {
    expect(line("each").text).toContain("大多数节十分钟左右")
    expect(FILM_NUMBERS.tenMinutes).toBe(110)
    expect(FILM_NUMBERS.tenMinutes / FILM_NUMBERS.lessons).toBeGreaterThan(0.5)
  })

  it("注意力 uses four chapters: one in the maths, one in each of the first three stages", () => {
    expect(line("eg").text).toContain("直接用到四章：数学补给里一章，第一、二、三阶段各一章")
    expect(FILM_NUMBERS.attentionUses).toHaveLength(4)
    expect(FILM_NUMBERS.attentionUseStages).toEqual(["prereq", "learn", "nn", "transformer-stage"])
    for (const id of FILM_NUMBERS.attentionUses) expect(mapChapter(id).order).toBeLessThan(mapChapter("attention").order)
    // 「顺着往回找」 adds three more, the ones the experiment draws dashed: 7 chapters back in all
    expect(FILM_NUMBERS.attentionBack).toEqual(["fit", "neurons", "training"])
    expect(upstream("attention", true)).toHaveLength(FILM_NUMBERS.attentionUses.length + FILM_NUMBERS.attentionBack.length)
  })

  it("the line and its loss are the fit lesson's: start A, loss 5.023, falling under gradient descent", () => {
    expect(FILM_NUMBERS.lossStart).toBe(fLoss(lossAt(STARTS.A.w, STARTS.A.b)))
    expect(FILM_NUMBERS.lossStart).toBe("5.023")
    expect(Number(FILM_NUMBERS.lossEnd)).toBeLessThan(0.1)
  })

  it("a very small network: 105 knobs, counted by the engine", () => {
    expect(FILM_NUMBERS.netParams).toBe(105)
    expect(line("nn").caption).toContain(`就有 ${FILM_NUMBERS.netParams} 个`)
    expect(line("nn").text).toContain("一百零五个")
  })

  it("the poem is the corpus's: 李白《静夜思》 as 《全唐诗》 has it", () => {
    const corpus = JSON.parse(readFileSync("public/data/corpus/tang-wujue.json", "utf8")) as { poems: [string, string, string][] }
    const poem = corpus.poems.find(([author, title]) => author === "李白" && title === "静夜思")
    expect(poem).toBeTruthy()
    expect(poem![2].startsWith(FILM_NUMBERS.poem)).toBe(true)
  })

  it("「我的模型」: six stops named in MyModel.tsx's order, all in the first four stages", () => {
    expect(line("mine").text).toContain("六站")
    expect(MY_MODEL_STAGES).toHaveLength(6)
    const list = line("list").text
    let from = 0
    for (const s of MY_MODEL_STAGES) {
      const word = s.id === "sft" ? "微调" : s.title
      const at = list.indexOf(word, from)
      expect(at, s.title).toBeGreaterThanOrEqual(from)
      from = at
    }
    expect(line("where").text).toContain("都排在前四个阶段")
    const firstFour = MAIN_STAGES.slice(0, 4).map((s) => s.id)
    for (const id of MY_MODEL_STAGE_IDS) expect(firstFour).toContain(id)
    expect(FILM_NUMBERS.myModel.map((s) => s.title)).toEqual(MY_MODEL_STAGES.map((s) => s.title))
  })

  it("names the experiment, its switch and the self-test the way the page does", () => {
    expect(LAB_TITLE).toBe("点一章，看它用到前面哪几章")
    expect(line("todo").text).toContain("看它用到前面哪几章")
    expect(line("todo").caption).toContain(`「${ALL_BACK_LABEL}」`)
    expect(MATH_CHECK).toHaveLength(8)
    expect(line("math").text).toContain("八道数学自测，一题对应数学补给的一节")
    expect(FILM_NUMBERS.mathTitles).toEqual(mapChapter("math").lessons.map((l) => l.lesson.title))
  })

  it("never says where Agent's chapter leads back to: that is the prediction's to ask", () => {
    // the prediction: open 「顺着往回找」 on Agent's chapter, how far back does it go? (the maths)
    expect(upstream("agent", true)).toContain("math")
    for (const l of script.lines) {
      const all = `${l.text}${"caption" in l ? l.caption : ""}`
      if (all.includes("Agent")) expect(all, l.id).not.toMatch(/第一阶段|数学|往回|一路连/)
    }
  })

  it("the poster is the road with 注意力 picked", () => {
    expect(film.poster).toBeGreaterThan(film.timing.beats.fourCh)
    expect(film.poster).toBeLessThan(film.timing.beats.one)
  })
})
