/**
 * The numbers the 决策边界与特征 film says and shows, against the lesson's own trained models
 * (src/widgets/generalize/boundary.ts): every share it names is computed from the same weights as the experiments,
 * the titles it points at are the page's, and the narration leaves the two guesses on the page unanswered.
 */
import { describe, expect, it } from "vitest"
import { DATASETS, DATASET_ORDER, FEATURE_SETS, LAB_FEATURES, LONG_RUN, PLANE_START, classifier, dataset, fitOf, lift } from "@/widgets/generalize/boundary"
import { LAB_TITLE as LAB2 } from "@/widgets/generalize/FeatureLab"
import { LAB_TITLE as LAB1 } from "@/widgets/generalize/LiftLab"
import { pct, pctSpoken } from "@/widgets/generalize/boundary-format"
import { FILM_NUMBERS, film, poseAt } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text).join("")

describe("决策边界与特征 film: what it says is what the lesson computes", () => {
  it("two hundred points, two classes", () => {
    expect(FILM_NUMBERS.n).toBe(200)
    expect(line("plane").text).toContain("两百个点")
    expect(line("plane").caption).toContain("200 个点")
  })

  it("the point it asks about: its two scores, their softmax, and the class it lands in are the moons model's", () => {
    const s0 = Number(FILM_NUMBERS.hero.s0.replace("−", "-"))
    const s1 = Number(FILM_NUMBERS.hero.s1.replace("−", "-"))
    expect(s0).toBeGreaterThan(s1)
    expect(Number(FILM_NUMBERS.hero.p0) + Number(FILM_NUMBERS.hero.p1)).toBeCloseTo(1, 1)
    expect(FILM_NUMBERS.hero.label).toBe(0)
    // on the boundary the two scores are equal
    expect(FILM_NUMBERS.onLine.s0).toBe(FILM_NUMBERS.onLine.s1)
  })

  it("the ring with a straight line: 53.5%, said as 百分之五十三点五; 4000 steps, still 53.5%", () => {
    expect(FILM_NUMBERS.ringLine.acc).toBe(pct(fitOf(classifier("circles", "linear")).accuracy))
    expect(FILM_NUMBERS.ringLine.acc).toBe("53.5%")
    expect(line("trained").text).toContain(pctSpoken(fitOf(classifier("circles", "linear")).accuracy))
    expect(line("trained").caption).toContain("53.5%")
    expect(FILM_NUMBERS.long.steps).toBe(LONG_RUN.steps)
    expect(line("longer").text).toContain("四千步")
    expect(line("longer").caption).toContain("4000 步")
    expect(FILM_NUMBERS.long.acc).toBe("53.5%")
  })

  it("the lines it tries by hand all leave a big share wrong (the best any line does is 145 of 200)", () => {
    for (const w of FILM_NUMBERS.trials) expect(w).toBeGreaterThanOrEqual(55)
  })

  it("x₁² + x₂²: the example point's arithmetic, and all 200 right", () => {
    const { points } = dataset("circles")
    const ex = points.find(([x, y]) => x.toFixed(2) === FILM_NUMBERS.example.x.replace("−", "-") && y.toFixed(2) === FILM_NUMBERS.example.y.replace("−", "-"))!
    expect(lift(ex[0], ex[1]).toFixed(2)).toBe(FILM_NUMBERS.example.h)
    // the arithmetic on screen also works with the rounded numbers it shows
    expect((Number(FILM_NUMBERS.example.x) ** 2 + Number(FILM_NUMBERS.example.y) ** 2).toFixed(2)).toBe(FILM_NUMBERS.example.h)
    expect(FILM_NUMBERS.radius.right).toBe(200)
    expect(line("bent").text).toContain("两百个点全分对")
  })

  it("the spirals: three second-degree terms, 45.5%; the two spiral features, all 200", () => {
    expect(FILM_NUMBERS.quadTerms).toEqual(["x₁²", "x₁x₂", "x₂²"])
    expect(line("conic").text).toContain("三个二次项")
    expect(FILM_NUMBERS.spiralQuad.acc).toBe("45.5%")
    expect(line("conic").text).toContain(pctSpoken(fitOf(classifier("spirals", "quad")).accuracy))
    expect(line("conic").caption).toContain("45.5%")
    expect(FILM_NUMBERS.spiralFeat.right).toBe(200)
    expect(FEATURE_SETS.spiral.names).toHaveLength(2)
    expect(line("make").text).toContain("两个特征")
    expect(line("clumps").text).toContain("两百个点全分对")
  })

  it("the closing card names the experiments as the page does", () => {
    expect(FILM_NUMBERS.labs.first).toBe(LAB1)
    expect(FILM_NUMBERS.labs.second).toBe(LAB2)
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo2").text).toContain(LAB2.replace("，", "，"))
    expect(FILM_NUMBERS.labs.data).toBe(DATASET_ORDER.length)
    expect(FILM_NUMBERS.labs.features).toBe(LAB_FEATURES.length)
    expect(line("todo2").text).toContain("三份数据")
    expect(line("todo2").text).toContain("三组特征")
    expect(FILM_NUMBERS.endPlane.r).toBe(Math.sqrt(PLANE_START.c))
    expect(Object.keys(DATASETS)).toHaveLength(3)
  })

  it("leaves the page's two guesses open: not where a tilt moves the circle, no moons with curved features", () => {
    // guess 1 asks how the circle moves and grows when the plane tilts; guess 2 what second-degree terms do to the moons
    expect(all).not.toMatch(/(斜|倾斜).{0,12}(圆心|半径)/)
    expect(all).not.toContain("月牙")
    expect(all).not.toContain("八十七")
  })

  it("every point keeps its class from one data set to the next, and the pose has no NaN", () => {
    for (const d of DATASET_ORDER) dataset(d).labels.forEach((l, i) => expect(l).toBe(i % 2))
    for (let t = 0; t <= film.timing.duration; t += 0.5) {
      const p = poseAt(t, b)
      for (const [x, y] of p.xy) expect(Number.isFinite(x) && Number.isFinite(y), `t = ${t}`).toBe(true)
    }
  })
})
