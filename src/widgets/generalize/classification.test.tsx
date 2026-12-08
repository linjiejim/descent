/**
 * The maths behind generalize/classification (src/widgets/generalize/classification.ts and its two experiments): the
 * data are what the recipe says, the engine trained the classifier to a standstill, softmax and the loss are the
 * engine's, and every number the text quotes is the one the experiments show. Facts: docs/facts/generalize/classification.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { crossEntropy, param, tensor } from "@/engine"
import {
  CENTRES,
  DATA_RECIPE,
  FAR,
  FRAME,
  LN3,
  N,
  POINTS,
  PREDICT_SCALE,
  SCALES,
  TRAIN,
  argmax,
  bestScale,
  biasSweep,
  demoIndex,
  lossOf,
  model,
  nearestDistance,
  readPoint,
  readSet,
  scoresAt,
  snapProbe,
  softmax,
  train,
  worstIndex,
} from "./classification"
import { fCE, fP, fPExact } from "./classification-format"
import { bestDuringTraining, clsValue } from "./ClassifyNumbers"
import { ScoreProbLab, fExp, pointNote, startState } from "./ScoreProbLab"
import { ScaleLab, lossCurve, scaleNote } from "./ScaleLab"

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)))
const m = model()

describe("the data", () => {
  it("is sixty points, twenty a class, two decimals, round the three centres", () => {
    expect(N).toBe(60)
    for (const k of [0, 1, 2]) {
      const pts = POINTS.filter((p) => p.label === k)
      expect(pts.length).toBe(DATA_RECIPE.perClass)
      const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length
      const my = pts.reduce((a, p) => a + p.y, 0) / pts.length
      // the clouds sit round their centres (spread 1, 20 points: the mean is within about 0.7)
      expect(Math.hypot(mx - CENTRES[k][0], my - CENTRES[k][1])).toBeLessThan(0.7)
    }
    for (const p of POINTS) {
      expect(Math.round(p.x * 100) / 100).toBe(p.x)
      expect(Math.round(p.y * 100) / 100).toBe(p.y)
      // every point is on the experiments' plane
      expect(Math.abs(p.x)).toBeLessThan(FRAME.x[1])
      expect(Math.abs(p.y)).toBeLessThan(FRAME.y[1])
    }
  })

  it("overlaps: no straight lines get every point right, and the trained classifier gets 53 of 60", () => {
    expect(readSet(m).correct).toBe(53)
    expect(clsValue("acc")).toBe("88.3%")
    expect(clsValue("wrong")).toBe("7")
  })
})

describe("the training run", () => {
  const run = train()
  it("is the engine's gradient descent on the mean cross-entropy, run until it stops moving", () => {
    expect(run.loss.length).toBe(TRAIN.steps + 1)
    expect(run.gradNorm).toBeLessThan(1e-5)
    expect(fCE(run.loss[0])).toBe("1.116")
    expect(run.loss[0].toFixed(2)).toBe("1.12")
    expect(fCE(run.loss[TRAIN.steps])).toBe("0.236")
    expect(run.correct[0]).toBe(19)
    expect(run.correct[TRAIN.steps]).toBe(53)
    // the loss never goes up
    for (let s = 1; s < run.loss.length; s++) expect(run.loss[s]).toBeLessThanOrEqual(run.loss[s - 1] + 1e-6)
  })

  it("the last step's loss is what the double-precision reading of the trained weights gives, and the engine's crossEntropy agrees", () => {
    const logits = tensor(POINTS.flatMap((p) => scoresAt(m, p.x, p.y)), [N, 3])
    const engine = crossEntropy(logits, POINTS.map((p) => p.label)).item()
    close(engine, readSet(m).loss, 1e-6)
    close(run.loss[TRAIN.steps], readSet(m).loss, 1e-5)
  })

  it("got the most points right at step 2 (55), not at the end (53): the lowest loss is not the best accuracy", () => {
    expect(bestDuringTraining()).toEqual({ step: 2, correct: 55 })
    expect(clsValue("peakStep")).toBe("2")
    expect(clsValue("peakCorrect")).toBe("55")
    expect(run.loss[2]).toBeGreaterThan(run.loss[TRAIN.steps])
  })
})

describe("softmax and the loss", () => {
  it("softmax is e to each score over their sum: positive, adds up to 1, keeps the order, ignores a common shift", () => {
    for (const s of [[-0.46, 1.17, -1.2], [0, 0, 0], [30, -30, 0], [1, 0]]) {
      const p = softmax(s)
      const e = s.map(Math.exp)
      const sum = e.reduce((a, b) => a + b, 0)
      p.forEach((v, k) => close(v, e[k] / sum, 1e-12))
      close(p.reduce((a, b) => a + b, 0), 1, 1e-12)
      expect(argmax(p)).toBe(argmax(s))
      const shifted = softmax(s.map((v) => v + 10))
      shifted.forEach((v, k) => close(v, p[k], 1e-12))
    }
  })

  it("two scores 1 apart: the probabilities are e ≈ 2.718 times apart; two classes is the sigmoid of the difference", () => {
    const p = softmax([1, 0])
    close(p[0] / p[1], Math.E, 1e-12)
    for (const [a, b] of [[1.3, -0.4], [-2, 0.5]]) close(softmax([a, b])[0], 1 / (1 + Math.exp(-(a - b))), 1e-12)
  })

  it("the loss is −ln of the right class's probability, also where that probability underflows", () => {
    const s = [-0.46, 1.17, -1.2]
    const p = softmax(s)
    for (const k of [0, 1, 2]) close(lossOf(s, k), -Math.log(p[k]), 1e-12)
    expect(Number.isFinite(lossOf([800, 0, 0], 1))).toBe(true)
    close(lossOf([800, 0, 0], 1), 800, 1e-9)
    close(lossOf([0, 0, 0], 2), LN3, 1e-12)
    expect(fCE(LN3)).toBe("1.099")
  })

  it("its gradient with respect to the scores is p minus the right class's indicator (the engine's backward)", () => {
    const d = POINTS[demoIndex(m)]
    const s = scoresAt(m, d.x, d.y)
    const z = param(Float32Array.from(s), [1, 3])
    const l = crossEntropy(z, [d.label])
    l.backward()
    const p = softmax(s)
    p.forEach((v, k) => close(z.grad![k], v - (k === d.label ? 1 : 0), 1e-6))
  })

  it("the first quiz's arithmetic", () => {
    expect((-Math.log(0.7)).toFixed(2)).toBe("0.36")
    expect((-Math.log(0.2)).toFixed(2)).toBe("1.61")
    expect((-Math.log(0.9)).toFixed(2)).toBe("0.11")
    expect((-Math.log(0.01)).toFixed(1)).toBe("4.6")
  })
})

describe("the example points", () => {
  it("the demo point: right, all three probabilities worth looking at; the Deeper's worked numbers", () => {
    const i = demoIndex(m)
    const d = POINTS[i]
    expect([d.x, d.y, d.label]).toEqual([0.14, -1.04, 1])
    const r = readPoint(m, d.x, d.y)
    expect(r.pick).toBe(d.label)
    expect(r.probs.map(fP)).toEqual(["0.152", "0.776", "0.072"])
    expect([clsValue("demoSA"), clsValue("demoSB"), clsValue("demoSC")]).toEqual(["−0.46", "1.17", "−1.20"])
    expect([clsValue("demoEA"), clsValue("demoEB"), clsValue("demoEC"), clsValue("demoESum")]).toEqual(["0.633", "3.229", "0.300", "4.162"])
    expect(clsValue("demoLoss")).toBe("0.254")
    // the worked numbers are consistent: each e^s over the sum is the probability
    close(Math.exp(r.scores[1]) / r.scores.reduce((a, s) => a + Math.exp(s), 0), r.probs[1], 1e-12)
  })

  it("the worst point: a C the model calls B with 0.935, C gets 0.055, loss 2.897", () => {
    const i = worstIndex(m)
    const w = POINTS[i]
    expect([w.x, w.y, w.label]).toEqual([0.68, -0.73, 2])
    const r = readPoint(m, w.x, w.y)
    expect(r.pick).toBe(1)
    expect(fP(r.probs[1])).toBe("0.935")
    expect(fP(r.probs[2])).toBe("0.055")
    expect(fCE(lossOf(r.scores, 2))).toBe("2.897")
    // it is the largest loss of the sixty
    expect(Math.max(...readSet(m).losses)).toBe(readSet(m).losses[i])
    expect([clsValue("worstClass"), clsValue("worstPickClass"), clsValue("worstP"), clsValue("worstPick"), clsValue("worstLoss")]).toEqual(["C 类", "B 类", "0.055", "0.935", "2.897"])
  })

  it("the far corner of the prediction: 3.3 from every point, and B takes all but 8.9 × 10⁻¹²", () => {
    expect([FAR.x, FAR.y]).toEqual([FRAME.x[1], FRAME.y[0]])
    expect(nearestDistance(FAR.x, FAR.y).toFixed(1)).toBe("3.3")
    expect(clsValue("farNear")).toBe("3.28")
    const r = readPoint(m, FAR.x, FAR.y)
    expect(r.pick).toBe(1)
    // three decimals would print 1.000, which is not exact: the format says so
    expect(fP(r.probs[1])).toBe("≈ 1")
    expect(clsValue("farGap")).toBe(fPExact(r.probs[0] + r.probs[2]))
    expect(clsValue("farGap")).toBe("8.9 × 10⁻¹²")
    expect([clsValue("farScore"), clsValue("farDiff2"), clsValue("farDiff3")]).toEqual(["15.04", "25.45", "30.12"])
    // the prediction's first option (about a third) is far off; the third (about 0) cannot be: they add up to 1
    expect(r.probs[1]).toBeGreaterThan(0.999)
  })

  it("far out is not always one class: in the top corner A and C scores stay close and the biggest probability is 0.883", () => {
    const r = readPoint(m, -4.5, 4.5)
    expect(r.probs[r.pick]).toBeLessThan(0.99)
    expect(fP(r.probs[r.pick])).toBe("0.883")
    // the note gives the distance and the score gap, it does not claim the spot sits on a boundary
    const n = pointNote(m, -4.5, 4.5, 0).text
    expect(n).toContain("0.883")
    expect(n).not.toContain("贴着")
  })

  it("a far spot with a probability just under 0.99 is described by its numbers: (−2.1, 4.1) is 2.65 from the data, C is 0.990 and 4.58 above A", () => {
    const r = readPoint(m, -2.1, 4.1)
    const gap = r.scores[r.pick] - r.scores[0]
    expect(nearestDistance(-2.1, 4.1).toFixed(2)).toBe("2.65")
    expect(fP(r.probs[r.pick])).toBe("0.990")
    expect(gap.toFixed(2)).toBe("4.58")
    expect(pointNote(m, -2.1, 4.1, r.pick).text).toContain("高 4.58")
  })

  it("under half, the note says no class passes a half, not that the three scores are close: (−0.8, 0.5) has A 0.498, B 0.003, C 0.499", () => {
    const r = readPoint(m, -0.8, 0.5)
    expect(r.probs.map(fP)).toEqual(["0.498", "0.003", "0.499"])
    const n = pointNote(m, -0.8, 0.5, 2).text
    expect(n).toContain("没有哪一类的概率超过一半")
    expect(n).not.toContain("离得近")
  })
})

describe("the second experiment: every score times one factor", () => {
  it("never changes the accuracy", () => {
    for (const c of SCALES) expect(readSet(m, c).correct).toBe(53)
  })

  it("the loss is lowest at the trained ×1, convex in the factor; ×3 gives 0.400, ×10 is worse than a third each", () => {
    expect(Math.abs(bestScale(m) - 1)).toBeLessThan(0.001)
    const base = readSet(m).loss
    for (const c of SCALES) if (c !== 1) expect(readSet(m, c).loss).toBeGreaterThan(base)
    const at3 = readSet(m, PREDICT_SCALE)
    expect(PREDICT_SCALE).toBe(3)
    expect(fCE(at3.loss)).toBe("0.400")
    expect(clsValue("predictLoss")).toBe("0.400")
    expect(clsValue("predictShare")).toBe("95%")
    // the 600 steps stop near, not at, the lowest point: the gradient is under 1e-6 and the exact lowest factor is a hair above 1
    expect(train().gradNorm).toBeGreaterThan(8e-7)
    expect(train().gradNorm).toBeLessThan(9.5e-7)
    const fine = (c: number) => readSet(m, c).loss
    expect(fine(1.00001)).toBeLessThan(fine(1))
    expect(fine(1.00001)).toBeLessThan(fine(1.0001))
    expect(fCE(readSet(m, 10).loss)).toBe("1.205")
    expect(readSet(m, 10).loss).toBeGreaterThan(LN3)
    // the curve on the page goes down to ×1 and up after
    const curve = lossCurve()
    const lowest = curve.reduce((a, p) => (p[1] < a[1] ? p : a))
    close(lowest[0], 1, 1e-9)
    for (let i = 1; i < curve.length; i++) if (curve[i][0] <= 1) expect(curve[i][1]).toBeLessThan(curve[i - 1][1])
    for (let i = 1; i < curve.length; i++) if (curve[i - 1][0] >= 1) expect(curve[i][1]).toBeGreaterThan(curve[i - 1][1])
  })

  it("×3: the right points' loss goes down, the wrong ones' up by more", () => {
    const a = readSet(m)
    const c = readSet(m, 3)
    let rightDown = 0
    let wrongUp = 0
    a.losses.forEach((l, i) => {
      if (a.wrong[i]) wrongUp += c.losses[i] - l
      else rightDown += l - c.losses[i]
    })
    expect(rightDown).toBeGreaterThan(0)
    expect(wrongUp).toBeGreaterThan(rightDown)
  })

  it("its note says what changes and what does not", () => {
    expect(scaleNote(1).text).toContain("0.236")
    expect(scaleNote(3).text).toContain("88.3%")
    expect(scaleNote(3).text).toContain("0.400")
    expect(scaleNote(0.5).text).toContain("往三分之一靠拢")
    expect(scaleNote(10).text).toContain("比三类各给三分之一的交叉熵基线（1.099）还高")
    // ×10: the wrong points are 99.85% of the loss, shown as 99.9%, not as everything
    expect(scaleNote(10).text).toContain("99.9%")
    expect(scaleNote(10).text).not.toContain("100%")
  })
})

describe("the first experiment", () => {
  it("starts on the demo point with its own class as the answer", () => {
    const s = startState()
    expect(s).toEqual({ x: 0.14, y: -1.04, label: 1 })
    const n = pointNote(m, s.x, s.y, s.label)
    expect(n.tone).toBe("good")
    expect(n.text).toContain("判对了")
    expect(n.text).toContain("0.254")
    expect(n.text).toContain("正确答案")
  })

  it("its note at the far corner says the probability is still near 1", () => {
    const n = pointNote(m, FAR.x, FAR.y, 1)
    expect(n.tone).toBe("warn")
    expect(n.text).toContain("≈ 1")
    expect(n.text).not.toContain("1.000")
    expect(n.text).toContain("3.28")
  })

  it("its note on the worst point, with its own class, says wrong", () => {
    const w = POINTS[worstIndex(m)]
    const n = pointNote(m, w.x, w.y, w.label)
    expect(n.tone).toBe("bad")
    expect(n.text).toContain("判错了")
    expect(n.text).toContain("2.897")
  })

  it("an answer picked by hand is called an assumption and names the data point's real class", () => {
    const w = POINTS[worstIndex(m)]
    const n = pointNote(m, w.x, w.y, 1, true, w.label)
    expect(n.text).toContain("假设的答案")
    expect(n.text).not.toContain("正确答案")
    expect(n.text).toContain("这个数据点真正的类是 C 类")
    expect(pointNote(m, 0, 0, 1, true, null).text).not.toContain("真正的类")
  })

  it("the probe snaps to the slider grid and stays on the plane", () => {
    expect(snapProbe(9)).toBe(4.5)
    expect(snapProbe(-9)).toBe(-4.5)
    expect(snapProbe(1.234)).toBe(1.2)
  })

  it("e to a score reads cleanly from tiny to huge", () => {
    expect(fExp(Math.exp(-0.46))).toBe("0.631")
    expect(fExp(Math.exp(15.04))).toBe("3.4 × 10⁶")
    expect(fExp(Math.exp(-15.07))).toBe("2.9 × 10⁻⁷")
  })

  it("every corner of the plane and every answer gives finite numbers", () => {
    for (const x of [FRAME.x[0], 0, FRAME.x[1]])
      for (const y of [FRAME.y[0], 0, FRAME.y[1]])
        for (const k of [0, 1, 2]) {
          const r = readPoint(m, x, y)
          expect(r.probs.every(Number.isFinite)).toBe(true)
          expect(Number.isFinite(lossOf(r.scores, k))).toBe(true)
          expect(pointNote(m, x, y, k).text).not.toMatch(/NaN|undefined|Infinity/)
        }
  })
})

describe("the widgets render", () => {
  it("ScoreProbLab shows the demo point's numbers, and clicking an answer changes the loss", () => {
    render(<ScoreProbLab />)
    expect(screen.getAllByText("0.776").length).toBeGreaterThan(0)
    expect(screen.getAllByText("0.254").length).toBeGreaterThan(0)
    expect(screen.queryByText("假设")).toBeNull()
    fireEvent.click(screen.getByRole("radio", { name: "C 类" }))
    expect(screen.getAllByText(fCE(-Math.log(readPoint(m, 0.14, -1.04).probs[2]))).length).toBeGreaterThan(0)
    // the demo point is really B: C is now the reader's assumption, and the page says so
    expect(screen.getAllByText("假设").length).toBeGreaterThan(0)
    expect(document.body.textContent).toContain("这个数据点真正的类是 B 类")
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
  })

  it("ScaleLab starts at ×1 with the trained numbers", () => {
    render(<ScaleLab />)
    expect(screen.getAllByText("88.3%").length).toBeGreaterThan(0)
    expect(screen.getAllByText("0.236").length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})

describe("the film's knob", () => {
  it("class C's bias moves the accuracy in whole steps and the loss smoothly, lowest at the trained value", () => {
    const sweep = biasSweep(m, 801, 1)
    const at0 = sweep.findIndex((s) => Math.abs(s.d) < 1e-9)
    expect(sweep[at0].correct).toBe(53)
    for (let i = 1; i < sweep.length; i++) expect(Math.abs(sweep[i].correct - sweep[i - 1].correct)).toBeLessThanOrEqual(1)
    const lows = sweep.reduce((a, s) => (s.loss < a.loss ? s : a))
    expect(Math.abs(lows.d)).toBeLessThan(0.01)
    // 多半没有点换边: of the 800 nudges of 0.0025 between neighbouring settings, 8 change the count
    let changes = 0
    for (let i = 1; i < sweep.length; i++) if (sweep[i].correct !== sweep[i - 1].correct) changes++
    expect(changes).toBe(8)
    // the plateau the film turns along, and where it steps
    let i = at0
    while (sweep[i - 1].correct === 53) i--
    expect(sweep[i].d).toBeGreaterThan(-0.199)
    expect(sweep[i - 1].d).toBeLessThan(-0.199)
    expect(sweep[i - 1].correct).toBe(54)
  })
})
