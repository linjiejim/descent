/**
 * The numbers the 决策树与集成 film says and shows, against the lesson's own models (src/widgets/classic): the film
 * draws every tree, forest and boosting from the same functions the experiments run, and these are the ones the
 * narration names. Also: the film leaves both predictions unanswered.
 */
import { describe, expect, it } from "vitest"
import { DATA_RECIPE, FOREST } from "@/widgets/classic/trees"
import { BOOST_FEW, DEEP } from "@/widgets/classic/trees-lab"
import { fAccWhole } from "@/widgets/classic/trees-format"
import { treesValue } from "@/widgets/classic/TreesNumbers"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("决策树与集成 film: the numbers on screen are the lesson's", () => {
  it("the first cut: x₁ ≤ t with t ≈ −0.05, Gini 0.49 → 0.40", () => {
    expect(FILM_NUMBERS.rootFeature).toBe(0)
    expect(FILM_NUMBERS.rootX.toFixed(2)).toBe("-0.05")
    expect(FILM_NUMBERS.rootBefore.toFixed(2)).toBe("0.49")
    expect(FILM_NUMBERS.rootAfter.toFixed(2)).toBe("0.40")
    expect(line("root").text).toContain("切点约在负零点零五")
    expect(line("root").text).toContain("从零点四九降到零点四零")
    expect(line("root").caption).toContain("约在 −0.05")
    expect(line("root").caption).toContain("从 0.49 降到 0.40")
  })

  it("depth 4: 85% on the test points; from depth 10 every training point right, 82% on the test", () => {
    expect(fAccWhole(FILM_NUMBERS.d4Test)).toBe("85%")
    expect(line("four").text).toContain("深度四时")
    expect(line("four").text).toContain("百分之八十五")
    expect(line("four").caption).toContain("85%")
    expect(FILM_NUMBERS.pure).toBe(10)
    expect(FILM_NUMBERS.pureTrain).toBe(1)
    expect(fAccWhole(FILM_NUMBERS.pureTest)).toBe("82%")
    expect(line("ten").text).toContain("到深度十，训练点全对")
    expect(line("ten").text).toContain("百分之八十二")
    expect(line("ten").caption).toContain("82%")
  })

  it("about one label in ten is flipped, and the camera's point is one of them", () => {
    expect(DATA_RECIPE.noise).toBe(0.1)
    expect(FILM_NUMBERS.flipped).toBe(21)
    expect(line("flipped").text).toContain("约一成类别是随机翻过的")
    expect(FILM_NUMBERS.focusFlipped).toBe(true)
  })

  it("redrawn trees: the picture's eight tries run 78%–86%, the four shown among them", () => {
    expect(FILM_NUMBERS.bootTries).toBe(8)
    expect(fAccWhole(FILM_NUMBERS.bootLow)).toBe("78%")
    expect(fAccWhole(FILM_NUMBERS.bootHigh)).toBe("86%")
    for (const a of FILM_NUMBERS.bootShown) {
      expect(a).toBeGreaterThanOrEqual(FILM_NUMBERS.bootLow)
      expect(a).toBeLessThanOrEqual(FILM_NUMBERS.bootHigh)
    }
    expect(line("jumpy").text).toContain("百分之七十八到八十六之间跳")
  })

  it("the forest: 200 trees cut all the way down, 87%; one such tree 82%", () => {
    expect(FILM_NUMBERS.forestMany).toBe(200)
    expect(fAccWhole(FILM_NUMBERS.forestTest)).toBe("87%")
    expect(fAccWhole(FILM_NUMBERS.deepTreeTest)).toBe("82%")
    expect(treesValue("forestManyTest")).toBe("87.3%")
    expect(line("forestNum").text).toContain("两百棵切到底的树投票，测试点对百分之八十七")
    expect(line("forestNum").text).toContain("单独一棵切到底的树是百分之八十二")
    expect(line("forestNum").caption).toContain("200 棵")
    expect(DEEP).toBeGreaterThanOrEqual(FILM_NUMBERS.pure)
    expect(FOREST.mtry).toBe(1)
  })

  it("the boosting the film grows is the lesson's: depth 3, its first 20 trees, learning rate 0.1", () => {
    expect(FILM_NUMBERS.boostFew).toBe(BOOST_FEW)
    expect(FILM_NUMBERS.learningRate).toBe(0.1)
    expect(line("boostStep").text).toContain("乘个小系数")
    expect(line("boostStep").text.indexOf("均方误差")).toBeLessThan(line("boostStep").text.indexOf("还差多少"))
  })

  it("the study: 2022, 45 datasets of medium size, conditions said out loud", () => {
    expect(line("study").text).toContain("二零二二年")
    expect(line("study").text).toContain("四十五份中等大小")
    expect(line("study").caption).toContain("45 份")
    expect(line("caveat").text).toContain("中等大小数据上的结论")
    expect(line("caveat").text).toContain("还在争论")
    // the findings about useless columns and mixing columns are the basic networks', not every network's
    expect(line("useless").text).toContain("全连接网络")
    expect(line("columns").text).toContain("全连接网络")
  })

  it("leaves both predictions unanswered: no turned data, nothing on boosting with many trees", () => {
    for (const l of script.lines) {
      if (l.id !== "todo2") expect(l.text).not.toMatch(/转/)
      // 过拟合 is named for the one tree (line "ten"); the boosting's fall with many trees is never said
      if (l.id !== "ten") expect(l.text).not.toMatch(/过拟合/)
    }
    for (const id of ["boost", "boostStep", "gd", "todo1", "watch"]) expect(line(id).text).not.toMatch(/掉|变差|下降得|越加越/)
    expect(line("todo2").text).not.toMatch(/变差|下降|掉/)
  })

  it("the poster is the forest's vote with its accuracy", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.p87)
    expect(film.poster).toBeLessThan(b.boost)
  })
})
