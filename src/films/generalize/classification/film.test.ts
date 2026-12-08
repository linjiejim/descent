/**
 * The numbers the 从数字到类别 film shows and says, against the lesson's classifier
 * (src/widgets/generalize/classification.ts): the film draws every bar and curve from the same data and the same
 * trained weights, and these are the ones the narration names. It also checks the film stays off the two predictions.
 */
import { describe, expect, it } from "vitest"
import { FAR, LN3, N, POINTS, PREDICT_SCALE, TRAIN, model, readPoint, readSet } from "@/widgets/generalize/classification"
import { fCE } from "@/widgets/generalize/classification-format"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const allText = script.lines.map((l) => l.text + ("caption" in l && l.caption ? l.caption : "")).join("")

describe("从数字到类别 film: the numbers on screen are the classifier's", () => {
  it("sixty points in three classes", () => {
    expect(N).toBe(60)
    expect(FILM_NUMBERS.n).toBe(60)
    expect(line("toy").caption).toContain("60 个点")
    expect(line("mean").caption).toContain("60 个点")
  })

  it("the example point: B 0.78, A 0.15, C 0.07, the same point as the first experiment's start", () => {
    expect(FILM_NUMBERS.demo.label).toBe(1)
    expect(FILM_NUMBERS.demo.probs).toEqual(["0.15", "0.78", "0.07"])
    expect(line("demo").caption).toContain("B 类分到 0.78，A 类 0.15，C 类 0.07")
    // B has the highest score: 判成 B 类
    expect(Math.max(...FILM_NUMBERS.demo.scores.map(Number))).toBe(Number(FILM_NUMBERS.demo.scores[1]))
  })

  it("+10 on every score leaves the probabilities as they were", () => {
    expect(FILM_NUMBERS.shifted).toEqual(FILM_NUMBERS.demo.probs)
    expect(line("shift").caption).toContain("都加上 10")
  })

  it("scores 1 apart: about 2.7 times", () => {
    expect(FILM_NUMBERS.ratio).toBe("2.7")
    expect(line("ratio").caption).toContain("2.7 倍")
  })

  it("B's score climbing by 2 puts more of the bar on B (拉得越开，越集中)", () => {
    expect(FILM_NUMBERS.climb).toBeGreaterThan(Number(FILM_NUMBERS.demo.probs[1]))
    expect(FILM_NUMBERS.climb.toFixed(2)).toBe("0.96")
  })

  it("−ln p at 1, 0.5, 0.1 and a third: 0, 0.69, 2.3, 1.1", () => {
    expect(FILM_NUMBERS.curve).toEqual({ p1: "0", p05: "0.69", p01: "2.3", third: "1.1" })
    expect(line("vals").caption).toContain("分到 1，损失是 0")
    expect(line("vals").caption).toContain("0.69")
    expect(line("vals").caption).toContain("2.3")
    expect(line("third").caption).toContain("1.1")
    expect(LN3.toFixed(1)).toBe("1.1")
  })

  it("the worked example: B's 0.78 gives about 0.25", () => {
    expect(FILM_NUMBERS.exLoss).toEqual({ p: "0.78", loss: "0.25" })
    expect(line("lnLine").caption).toContain("B 类的 0.78，损失约 0.25")
    expect(-Math.log(0.78)).toBeCloseTo(0.2485, 3)
  })

  it("the triangle: a C point the model gets wrong, C gets 0.055, loss 2.9", () => {
    expect(FILM_NUMBERS.worst.label).toBe(2)
    expect(FILM_NUMBERS.worst.pick).not.toBe(2)
    expect(FILM_NUMBERS.worst.p).toBe("0.055")
    expect(FILM_NUMBERS.worst.loss).toBe("2.9")
    expect(line("worst").caption).toContain("C 类")
    expect(line("worst").caption).toContain("0.055")
    expect(line("worst").caption).toContain("2.9")
    // it is a triangle: C's mark
    expect(POINTS[FILM_NUMBERS.worst.index].label).toBe(2)
  })

  it("the sixty losses average to the training's final loss", () => {
    expect(FILM_NUMBERS.mean).toBe("0.24")
    expect(FILM_NUMBERS.run.to).toBe(FILM_NUMBERS.mean)
  })

  it("the training run: 600 steps, 1.12 → 0.24, 53 of 60", () => {
    expect(FILM_NUMBERS.run).toEqual({ steps: 600, from: "1.12", to: "0.24", correct: 53 })
    expect(TRAIN.steps).toBe(600)
    const c = line("run").caption
    for (const s of ["600 步", "1.12", "0.24", "60 个点分对 53 个"]) expect(c).toContain(s)
  })

  it("the knob: the count holds on the plateau round the trained value, then steps by one", () => {
    const p = FILM_NUMBERS.plateau
    expect(p.flatTo).toBeLessThan(0)
    expect(Math.abs(p.after - p.from)).toBe(1)
    expect(p.switched).toBeGreaterThanOrEqual(0)
    const sweep = FILM_NUMBERS.sweep
    for (const s of sweep) if (s.d >= p.flatTo && s.d <= 0) expect(s.correct).toBe(p.from)
    // the loss is smooth and lowest at the trained value; the slope is drawn away from it
    const low = sweep.reduce((a, s) => (s.loss < a.loss ? s : a))
    expect(Math.abs(low.d)).toBeLessThan(0.01)
  })

  it("the film stays off the predictions: no far corner, no scaling every score", () => {
    for (const w of ["右下角", "乘以三", "三倍", "放大", "乘以"]) expect(allText).not.toContain(w)
    const far = readPoint(model(), FAR.x, FAR.y)
    expect(JSON.stringify(FILM_NUMBERS)).not.toContain(far.scores[far.pick].toFixed(2))
    expect(allText).not.toContain(fCE(readSet(model(), PREDICT_SCALE).loss))
  })

  it("the poster is chapter 2, after the three numbers land", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.pC)
    expect(film.poster).toBeLessThan(b.shift)
  })
})
