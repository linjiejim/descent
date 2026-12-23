/**
 * The numbers the 训练目标 film shows and says, against the model's own output (next-token-numbers.ts, which the
 * widget test recomputes), the titles it names, and the two predictions it must keep off the soundtrack.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB1 } from "@/widgets/pretraining/NextTokenGameLab"
import { LAB_TITLE as LAB2 } from "@/widgets/pretraining/NextTokenKindsLab"
import { NEXT_TOKEN } from "@/widgets/pretraining/next-token-numbers"
import { TEXT_NUMBERS } from "@/widgets/pretraining/NextTokenNum"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return "caption" in l && l.caption ? l.caption : l.text
}
const allText = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("训练目标 film: what it says is what it shows", () => {
  it("静夜思 is a training poem, and its numbers are the model's", () => {
    expect(NEXT_TOKEN.film.inTraining).toBe(true)
    expect(line("demo")).toContain("训练时读过")
    expect(FILM_NUMBERS.moonChar).toBe("月")
    expect(line("demo")).toContain(`「月」${FILM_NUMBERS.moon}`)
    expect(line("demo")).toContain(`「光」只有 ${FILM_NUMBERS.light}`)
    expect(line("bits")).toContain(`${FILM_NUMBERS.lightBits} 比特`)
    expect(line("comma")).toContain(FILM_NUMBERS.comma.replace(/\.\d+%/, "%"))
    expect(line("comma")).toContain(`${FILM_NUMBERS.commaBits} 比特`)
  })

  it("the vocabulary, the splits and the averages", () => {
    expect(line("flat")).toContain(`${FILM_NUMBERS.vocab} 个候选`)
    expect(line("flat")).toContain(`${FILM_NUMBERS.uniform} 比特`)
    expect(line("heldavg")).toContain(`${FILM_NUMBERS.heldPoems} 首`)
    expect(line("heldavg")).toContain(`${FILM_NUMBERS.held} 比特`)
    expect(line("read2")).toContain(`${FILM_NUMBERS.train} 首`)
  })

  it("names the experiments the way the page does", () => {
    expect(LAB1).toBe("你来当一回语言模型")
    expect(LAB2).toBe("换一种空，要知道的东西不一样")
    expect(line("you")).toContain("当模型")
    expect(line("vs")).toContain("交卷")
    expect(line("kinds")).toContain("6 类")
  })

  it("keeps both predictions off the soundtrack", () => {
    for (const n of [TEXT_NUMBERS.openingFloor, TEXT_NUMBERS.rhyme, TEXT_NUMBERS.rhymeFreq]) expect(allText).not.toContain(n)
    expect(allText).not.toMatch(/降到零|降不到|下限/)
  })

  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
