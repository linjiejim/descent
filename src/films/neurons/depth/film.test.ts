/**
 * The numbers the 宽度与深度 film shows and says, against the lesson's code: the film draws its networks, folds and
 * counts from the widgets' own functions, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { maxPiecesOneLayer, montufarPieces } from "@/widgets/neurons/depth"
import { SWEEP_SEEDS } from "@/widgets/neurons/depth-sweeps"
import { depthNumbers, depthValue } from "@/widgets/neurons/DepthNumbers"
import { LAB_TITLE as LAB1 } from "@/widgets/neurons/DepthLab"
import { LAB_TITLE as LAB2 } from "@/widgets/neurons/FoldLab"
import { foldNet, sample } from "@/widgets/neurons/fold"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("宽度与深度 film: the numbers on screen are the lesson's", () => {
  it("ten lines in general position cut the plane into 56 pieces, counted on the picture the film draws", () => {
    expect(FILM_NUMBERS.tenMax).toBe(56)
    expect(FILM_NUMBERS.tenPieces).toBe(56)
    expect(line("count").caption).toContain("十道直线")
    expect(line("count").caption).toContain("56 块")
  })

  it("folding the strip: 2, 4, 8, 16 pieces for 1–4 layers; one layer of the same 8 neurons, 9", () => {
    expect(FILM_NUMBERS.folds).toEqual([2, 4, 8, 16])
    expect(FILM_NUMBERS.wide8).toBe(9)
    expect(line("double").caption).toBe("照这个办法，每层对折一次：1 层 2 段，2 层 4 段，3 层 8 段，4 层 16 段。")
    expect(line("vsWide").caption).toContain("8 个神经元")
    expect(line("vsWide").caption).toContain("9 段")
    // the film's tent, folded k times, is the lab's folded network
    for (let k = 1; k <= 4; k++) {
      for (const [x, y] of sample(foldNet(k), 129)) {
        let v = x
        for (let i = 0; i < k; i++) v = v <= 0.5 ? 2 * v : 2 - 2 * v
        expect(y).toBeCloseTo(v, 5)
      }
    }
  })

  it("the bound: four layers of 8 at least 151552 pieces (15 万), the same 32 in one layer at most 529", () => {
    expect(montufarPieces([8, 8, 8, 8])).toBe(151552)
    expect(maxPiecesOneLayer(32)).toBe(529)
    const last = FILM_NUMBERS.chart[FILM_NUMBERS.chart.length - 1]
    expect(last).toEqual({ n: 32, flat: 529, deep: 151552 })
    expect(line("example").caption).toContain("至少能切出 15 万块")
    expect(line("example").caption).toContain("4 层每层 8 个")
    expect(line("example").caption).toContain("最多 529 块")
    expect(depthValue("deep4x8")).toBe("15.2 万")
    // the deep curve grows faster than the flat one at every step
    for (let i = 1; i < FILM_NUMBERS.chart.length; i++) expect(FILM_NUMBERS.chart[i].deep / FILM_NUMBERS.chart[i - 1].deep).toBeGreaterThan(FILM_NUMBERS.chart[i].flat / FILM_NUMBERS.chart[i - 1].flat)
  })

  it("the starts: 20 per network on the spiral; one layer of 16 got every point right 10 times, 4 × 4 never", () => {
    expect(SWEEP_SEEDS).toBe(20)
    expect(FILM_NUMBERS.rows).toEqual([
      { key: "spirals:1x16", ok: 10 },
      { key: "spirals:4x4", ok: 0 },
    ])
    expect(line("seeds").caption).toContain("同样 16 个神经元")
    expect(line("seeds").caption).toContain("20 个起点")
    expect(line("seeds").caption).toContain("一层 16 个，20 次里 10 次全对")
    expect(line("seeds").caption).toContain("4 层每层 4 个，一次也没有")
    const v = depthNumbers()
    expect([v.spOneOk, v.spFourOk]).toEqual([10, 0])
  })

  it("「段数多的贴得更近」: the one-layer fits of 3, 6, 24 pieces get closer to the curve each time", () => {
    const g = FILM_NUMBERS.fitGaps
    expect(g[1]).toBeLessThan(g[0])
    expect(g[2]).toBeLessThan(g[1])
    expect(g[2]).toBeLessThan(0.02)
  })

  it("the saw of chapter 4: 32 pieces from 10 neurons folded (5 layers; the page's guess asks about 6, 64); one layer needs at least 31", () => {
    expect(FILM_NUMBERS.saw).toEqual({ neurons: 10, pieces: 32, oneLayerAtLeast: 31 })
  })

  it("the networks drawn: the 1×6 shows six straight creases, the 2×6 bent second-layer creases", () => {
    expect(FILM_NUMBERS.net1Creases).toBe(6)
    expect(FILM_NUMBERS.net2.first).toBe(6)
    expect(FILM_NUMBERS.net2.second).toBeGreaterThanOrEqual(3)
    // the lit second-layer crease really turns, at corners the film marks
    expect(FILM_NUMBERS.bends).toBeGreaterThan(0)
  })

  it("the closing card names the experiments by their titles on the page", () => {
    expect(LAB1).toBe("搭一个网络，把两类点分开")
    expect(LAB2).toBe("对折纸条：加深和加宽")
    expect(line("todo3").text).toContain("对折纸条")
    expect(line("todo2").text).toContain("换一个起点")
    // the goals' budgets are said out loud
    expect(line("todo1").text).toContain("螺旋一共至多十二个")
    expect(line("todo1").caption).toContain("至多 12 个")
    // the closing card compares the same 6 neurons: 3 layers of 2 (8 pieces) against one layer of 6 (7 pieces), as the page does at k = 3
    expect([FILM_NUMBERS.fold3, FILM_NUMBERS.wide6]).toEqual([8, 7])
  })

  it("the film does not answer the prediction: no 「三个」 neurons enclosing the disc", () => {
    for (const l of script.lines) {
      expect(l.text).not.toMatch(/三个神经元|三道/)
      expect("caption" in l && l.caption ? l.caption : "").not.toMatch(/3 个神经元|3 道/)
    }
  })

  it("the poster is the 3D sheet with its crease lit, before the camera tilts down", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.creaseWord)
    expect(film.poster).toBeLessThan(b.wide)
  })
})
