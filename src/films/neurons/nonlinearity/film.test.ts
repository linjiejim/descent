/**
 * The numbers the 为什么要非线性 film shows and says, against the lesson's own functions
 * (src/widgets/neurons/nonlinearity.ts): the film draws every curve, matrix and boundary from them, and these are the
 * ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { STACK_TITLE } from "@/widgets/neurons/LinearStackLab"
import { RING_TITLE } from "@/widgets/neurons/RingGateLab"
import { GATE_LABEL, RING, RING_RESULTS, RING_TRAIN, apply, forward, matMul, ringSnapshots, trainedRing } from "@/widgets/neurons/nonlinearity"
import { FILM_NUMBERS, UAT_PIECES, film, filmStepAt, uatTarget } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const b = film.timing.beats

describe("为什么要非线性 film: the numbers on screen are the lesson's", () => {
  it("×2 + 1, then ×3 − 4, is ×6 − 1: as said, as captioned, as computed", () => {
    expect(FILM_NUMBERS.toy).toEqual({ w1: 2, b1: 1, w2: 3, b2: -4, w: 6, b: -1 })
    expect(line("one").text).toContain("乘二加一")
    expect(line("one").text).toContain("乘三减四")
    expect(line("one").caption).toContain("乘 2 加 1")
    expect(line("one").caption).toContain("乘 3 减 4")
    expect(line("merge1").text).toContain("乘六减一")
    expect(line("merge1").caption).toContain("乘 6 减 1")
    // the one input the pipeline runs through: 1 → 3 → 5, a point on 6x − 1
    expect(FILM_NUMBERS.runThrough).toEqual({ x: 1, mid: 3, out: 5 })
  })

  it("ReLU between them: flat at −4 left of −0.5, as said", () => {
    expect(FILM_NUMBERS.kink).toBe(-0.5)
    expect(FILM_NUMBERS.flat).toBe(-4)
    expect(line("flat").text).toContain("负零点五")
    expect(line("flat").caption).toContain("−0.5")
  })

  it("the two 2×2 layers multiply into the matrix and the list the film shows", () => {
    const [l1, l2] = FILM_NUMBERS.pair
    expect(matMul(l2.W, l1.W)).toEqual(FILM_NUMBERS.pairMerged.W)
    expect(apply(l2, l1.b)).toEqual(FILM_NUMBERS.pairMerged.b)
    // the bias shown on screen: W₂ × (1, 0) + (0, 2) = (2, 0) + (0, 2) = (2, 2)
    expect(l1.b).toEqual([1, 0])
    expect(l2.b).toEqual([0, 2])
    expect(l2.W.map((r) => r[0] * l1.b[0] + r[1] * l1.b[1])).toEqual([2, 0])
    expect(FILM_NUMBERS.pairMerged.b).toEqual([2, 2])
  })

  it("ten layers, a hundred; a hundred wide is still a 2×2 matrix", () => {
    expect(line("stack").caption).toContain("10 层、100 层")
    const wide = matMul(
      Array.from({ length: 2 }, () => Array(100).fill(1)),
      Array.from({ length: 100 }, () => [1, 1]),
    )
    expect([wide.length, wide[0].length]).toEqual([2, 2])
    expect(FILM_NUMBERS.wide.shapes).toBe("(2×100) · (100×2) → 2×2")
  })

  it("chapter 5 is the second experiment's own ReLU run, three layers: every point right from step 35, at 全分对了", () => {
    expect(line("again").text).toContain("三层线性层")
    expect(FILM_NUMBERS.firstAll()).toBe(RING_RESULTS.relu.first)
    expect(filmStepAt(b.all, b)).toBe(RING_RESULTS.relu.first)
    expect(FILM_NUMBERS.rightAt(filmStepAt(b.all, b))).toBe(RING.n)
    // The closed outline starts with its subtitle, and the all-right count comes in the next subtitle.
    const enclosedCaption = film.timing.captions.find((caption) => caption.text.includes("边界围成了一圈"))
    expect(enclosedCaption).toBeDefined()
    if (!enclosedCaption) throw new Error("missing subtitle for the closed outline")
    const enclosedStep = filmStepAt(enclosedCaption.start, b)
    expect(enclosedStep).toBe(30)
    expect(FILM_NUMBERS.rightAt(enclosedStep)).toBe(194)
    expect(filmStepAt(b.all + 2, b)).toBe(RING_TRAIN.steps)
    expect(FILM_NUMBERS.rightAt(RING_TRAIN.steps)).toBe(RING.n)
    expect(line("done").caption).toContain(`${RING.n} 个训练点，全分对`)
    // the snapshots are the same run as the experiment's
    const end = ringSnapshots("relu", 3, [RING_TRAIN.steps])[0].layers
    expect(end).toEqual(trainedRing("relu", 3).affines())
    // and the run only climbs to 200 by step 35: the film's step counter never shows a lower step after a higher one
    let last = -1
    for (let t = b.train; t <= b.all + 2; t += 0.1) {
      const s = filmStepAt(t, b)
      expect(s).toBeGreaterThanOrEqual(last)
      last = s
    }
  })

  it("each polyline of chapter 5 is exactly what one hidden layer of ReLUs draws", () => {
    for (const n of UAT_PIECES) {
      const xs = Array.from({ length: n + 1 }, (_, i) => -2 + (4 * i) / n)
      const ys = xs.map(uatTarget)
      const slope = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])
      // n hidden units: relu(x − xᵢ) for i = 0…n−1, the output layer adds them with the changes of slope
      const hidden = { W: xs.slice(0, n).map(() => [1]), b: xs.slice(0, n).map((x) => -x) }
      const out = { W: [xs.slice(0, n).map((_, i) => (i === 0 ? slope(0) : slope(i) - slope(i - 1)))], b: [ys[0]] }
      for (let k = 0; k <= 400; k++) {
        const x = -2 + k / 100
        const i = Math.min(n - 1, Math.floor(((x + 2) / 4) * n))
        const interp = ys[i] + slope(i) * (x - xs[i])
        expect(forward([hidden, out], [x], "relu")[0]).toBeCloseTo(interp, 9)
      }
    }
  })

  it("the closing card names the experiments as the page does", () => {
    expect(line("todo1").text).toContain(STACK_TITLE)
    expect(line("todo2").text).toContain(RING_TITLE)
    expect(line("todo1").text).toContain(GATE_LABEL.relu)
  })

  it("the film does not answer the guess before the second experiment (softmax at the end, no gate between)", () => {
    for (const l of script.lines) {
      expect(l.text).not.toContain("softmax")
      expect(l.text).not.toContain("概率")
    }
  })

  it("the poster is the ring with every point right", () => {
    expect(film.poster).toBeGreaterThan(b.all)
    // before the ring starts to fade for the theorem
    expect(film.poster).toBeLessThan(b.math - 0.6)
    expect(FILM_NUMBERS.rightAt(filmStepAt(film.poster, b))).toBe(RING.n)
  })
})
