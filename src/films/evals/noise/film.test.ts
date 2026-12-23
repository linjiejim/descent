/** evals/noise's film says what the lesson's simulation computes, on batches neither experiment uses. */
import { describe, expect, it } from "vitest"
import { BARS_TITLE } from "@/widgets/evals/NoiseBarsLab"
import { DUEL_TITLE } from "@/widgets/evals/NoiseDuelLab"
import { ruleRight } from "@/widgets/evals/noise"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return "caption" in l && l.caption ? l.caption : l.text
}
const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("榜单差 1 分 film", () => {
  it("batch one: +1, five against four, standard errors 3.0 and 6.4; batch two: −3", () => {
    expect(FILM_NUMBERS.first).toMatchObject({ strong: 72, weak: 71, onlyStrong: 5, onlyWeak: 4, paired: "3.0", unpaired: "6.4", diff: "+1.0" })
    expect(line("only")).toContain("强的独对 5 道，弱的独对 4 道")
    expect(line("sep")).toContain("3.0 个百分点")
    expect(line("sep")).toContain("6.4 个")
    expect(FILM_NUMBERS.second.diff).toBe("−3.0")
    expect(line("batch2")).toContain("低 3 分")
    expect(line("rig")).toContain("题库里 7% 的题一对一错，强的独对占全库 4%，弱的占 3%")
    expect(FILM_NUMBERS.truth).toEqual(["71%", "70%"])
  })
  it("questions needed: about 2700 paired, about 16000 unpaired", () => {
    expect(Math.round(FILM_NUMBERS.need.paired / 100) * 100).toBe(2700)
    expect(Math.round(FILM_NUMBERS.need.unpaired / 1000) * 1000).toBe(16000)
    expect(line("need")).toContain("配对约要 2700 题，不配对约要 1.6 万题")
  })
  it("names the experiments as the page does and keeps the prediction's answer off", () => {
    expect(line("todo1")).toContain(DUEL_TITLE.split("，")[0])
    expect(line("todo3")).toContain(BARS_TITLE.split("，")[1])
    expect(Math.round(ruleRight(100) * 100)).toBe(65)
    expect(all).not.toMatch(/65%|六成五|百分之六十五/)
  })
})
