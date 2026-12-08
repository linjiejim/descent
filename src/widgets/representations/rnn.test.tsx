/**
 * The maths behind representations/rnn (src/widgets/representations/rnn.ts and its experiment): the weights are what
 * the text says (orthogonal × g), the two curves are what they claim to be (checked against brute-force numbers), the
 * bound the text proves holds everywhere on the slider, the goals are out of reach at the start but reachable, and
 * every number the text quotes is the one the experiment shows. Facts: docs/facts/representations/rnn.md.
 */
import { describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { readFileSync } from "node:fs"
import {
  ALTS,
  CHARS,
  EXPLODE_FROM,
  FAR,
  GOALS,
  G_DEFAULT,
  G_RANGE,
  HOLD_WINDOW,
  N_EMBED,
  N_HIDDEN,
  NEAR,
  PARAMS,
  POEMS,
  PREDICT_G,
  Q_MATRIX,
  SEQ_LEN,
  VANISH_UPTO,
  analyze,
  CURVE_Y,
  curve,
  fRemain,
  firstCharDiff,
  judge,
  netAt,
  note,
  perStep,
  read,
  step,
} from "./rnn"
import { rnnValue } from "./RnnNumbers"
import { RnnMemoryLab, fTick } from "./RnnMemoryLab"

const grid = () => {
  const gs: number[] = []
  for (let g = G_RANGE.min; g <= G_RANGE.max + 1e-9; g += G_RANGE.step) gs.push(Math.round(g * 100) / 100)
  return gs
}

describe("the poems and the network", () => {
  it("the 40 characters are the corpus's 静夜思 and 春晓, in the 《全唐诗》 version", () => {
    const corpus = JSON.parse(readFileSync("public/data/corpus/tang-wujue.json", "utf8")) as { poems: [string, string, string][] }
    for (const p of POEMS) {
      const hit = corpus.poems.find(([a, t]) => a === p.author && t === p.title)
      expect(hit, p.title).toBeTruthy()
      expect(hit![2]).toBe(p.text)
    }
    expect(SEQ_LEN).toBe(40)
    expect(CHARS.slice(0, 5).join("")).toBe("床前看月光")
    expect(CHARS.slice(20, 25).join("")).toBe("春眠不觉晓")
  })

  it("W = g × an orthogonal matrix: every direction is stretched by exactly g", () => {
    for (let i = 0; i < N_HIDDEN; i++)
      for (let j = 0; j < N_HIDDEN; j++) {
        const d = Q_MATRIX[i].reduce((s, q, k) => s + q * Q_MATRIX[j][k], 0)
        expect(Math.abs(d - (i === j ? 1 : 0))).toBeLessThan(1e-12)
      }
    const v = Array.from({ length: N_HIDDEN }, (_, i) => Math.sin(i + 1))
    const len = (x: number[]) => Math.hypot(...x)
    for (const g of [0.3, 1, 1.7]) {
      const Wv = netAt(g).W.map((row) => row.reduce((s, w, k) => s + w * v[k], 0))
      expect(len(Wv)).toBeCloseTo(g * len(v), 10)
    }
  })

  it("the same weights are used at every step: 256 + 128 = 384 numbers, whatever the length", () => {
    expect(PARAMS).toBe(N_HIDDEN * N_HIDDEN + N_HIDDEN * N_EMBED)
    expect(PARAMS).toBe(384)
    expect(rnnValue("params")).toBe("384")
    expect(rnnValue("paramsW")).toBe("256")
    expect(rnnValue("paramsU")).toBe("128")
  })

  it("is deterministic, and every state is a number strictly between −1 and 1", () => {
    const a = read(netAt(1.3), CHARS)
    const b = read(netAt(1.3), CHARS)
    expect(a).toEqual(b)
    for (const h of a) for (const v of h) expect(Math.abs(v)).toBeLessThan(1)
  })

  it("the eight replacement characters are other characters of the poems", () => {
    expect(ALTS).toHaveLength(8)
    expect(ALTS).not.toContain(CHARS[0])
    for (const c of ALTS) expect(CHARS).toContain(c)
  })
})

describe("the two curves", () => {
  it("both start at 1 and are finite and positive wherever the slider goes", () => {
    for (const g of grid()) {
      const a = analyze(g)
      expect(a.kept[0], `kept g=${g}`).toBe(1)
      expect(a.grad[0], `grad g=${g}`).toBe(1)
      for (const v of [...a.kept, ...a.grad]) expect(Number.isFinite(v)).toBe(true)
      for (const v of a.grad) expect(v).toBeGreaterThan(0)
      for (const [, y] of curve(a.kept).concat(curve(a.grad))) expect(y).toBeGreaterThan(0)
    }
  })

  it("the recall signal is the Jacobian product: RMS of finite differences along coordinate directions matches", () => {
    // ∂h_{d+1}/∂h_1 by perturbing h_1 and running the same steps again, one coordinate at a time
    const g = 1.2
    const net = netAt(g)
    const states = read(net, CHARS)
    const eps = 1e-6
    for (const d of [1, 5, 12]) {
      let sum = 0
      for (let k = 0; k < N_HIDDEN; k++) {
        let h = states[0].slice()
        h[k] += eps
        for (let t = 1; t <= d; t++) h = step(net, h, CHARS[t])
        for (let i = 0; i < N_HIDDEN; i++) sum += ((h[i] - states[d][i]) / eps) ** 2
      }
      expect(Math.sqrt(sum / N_HIDDEN)).toBeCloseTo(analyze(g).grad[d], 5)
    }
  })

  it("the trace is the mean state difference after swapping the first character, over its value at step one", () => {
    const g = 0.9
    const diffs = ALTS.map((alt) => firstCharDiff(netAt(g), alt))
    const mean = (t: number) => diffs.reduce((s, d) => s + d[t], 0) / diffs.length
    const a = analyze(g)
    for (const d of [0, 3, 10, 30]) expect(a.kept[d]).toBeCloseTo(mean(d) / mean(0), 12)
  })

  it("for small g the two curves (trace, recall signal) lie within 25% of each other, up to 30 steps", () => {
    for (const g of [0.5, 0.7, 0.9]) {
      const a = analyze(g)
      for (let d = 0; d <= FAR; d++) {
        const r = a.kept[d] / a.grad[d]
        expect(r, `g=${g} d=${d}`).toBeGreaterThan(0.8)
        expect(r, `g=${g} d=${d}`).toBeLessThan(1.25)
      }
    }
  })

  it("g ≤ 1: the recall signal never exceeds g^d (the bound the text proves), at every slider position", () => {
    for (const g of grid().filter((x) => x <= 1)) {
      const a = analyze(g)
      for (let d = 0; d < SEQ_LEN; d++) expect(a.grad[d], `g=${g} d=${d}`).toBeLessThanOrEqual(a.bound[d] * (1 + 1e-9))
    }
    // and for g < 1 it really is exponentially small by step 30
    expect(analyze(0.5).grad[FAR]).toBeLessThan(1e-6)
  })

  it("for g ≤ 1 the recall signal only goes down; past about 1.5 it climbs above its start", () => {
    for (const g of grid().filter((x) => x <= 1.1)) {
      const a = analyze(g)
      for (let d = 1; d < SEQ_LEN; d++) expect(a.grad[d], `g=${g}`).toBeLessThan(a.grad[d - 1])
    }
    expect(Math.max(...analyze(2).grad)).toBeGreaterThan(10)
  })
})

describe("the prediction: g = 1", () => {
  const a = analyze(PREDICT_G)
  it("the question's g is 1, the experiment opens somewhere else (no answer in the readouts before the bet), and at 30 steps about 1% is left: the third option", () => {
    expect(PREDICT_G).toBe(1)
    expect(G_DEFAULT).not.toBe(PREDICT_G)
    expect(rnnValue("predictG")).toBe("1.00")
    expect(fRemain(a.grad[FAR])).toBe("1.1%")
    expect(rnnValue("predictFar")).toBe("1.1%")
    // the options: ~100%, ~half, ~1%, below 0.01%: only the third fits
    expect(a.grad[FAR]).toBeGreaterThan(0.005)
    expect(a.grad[FAR]).toBeLessThan(0.02)
  })
  it("per step it multiplies by 0.86 on average, and 0.86^30 is the 1.1%", () => {
    expect(perStep(a).toFixed(2)).toBe("0.86")
    expect(rnnValue("predictStep")).toBe("0.86")
    expect(Math.pow(0.86, 30)).toBeGreaterThan(0.0105)
    expect(Math.pow(0.86, 30)).toBeLessThan(0.0115)
    // the unrounded per-step factor gives the reading itself
    expect(rnnValue("predictStepFine")).toBe("0.861")
    expect(Math.pow(perStep(a), FAR)).toBeCloseTo(a.grad[FAR], 12)
  })
  it("with g = 1 every step still shrinks: only tanh's slope can do that (the matrix keeps length)", () => {
    for (let d = 1; d < SEQ_LEN; d++) expect(a.grad[d]).toBeLessThan(a.grad[d - 1])
    expect(fRemain(a.grad[NEAR])).toBe(rnnValue("predictNear"))
  })
})

describe("the goals", () => {
  it("none is met at the start", () => {
    expect(judge(analyze(G_DEFAULT))).toEqual({ vanish: false, explode: false, hold: false })
  })
  it("each is reachable with a value of the slider", () => {
    expect(judge(analyze(0.7)).vanish).toBe(true)
    expect(judge(analyze(1.7)).explode).toBe(true)
    expect(judge(analyze(1.3)).hold).toBe(true)
  })
  it("the 'hold' window is one unbroken stretch above 1, and the numbers the text quotes are its ends", () => {
    const ok = grid().filter((g) => judge(analyze(g)).hold)
    expect(ok).toHaveLength(HOLD_WINDOW.count)
    expect(ok[0]).toBe(HOLD_WINDOW.lo)
    expect(ok[ok.length - 1]).toBe(HOLD_WINDOW.hi)
    expect(Math.round(((HOLD_WINDOW.hi - HOLD_WINDOW.lo) * 100)) + 1).toBe(HOLD_WINDOW.count)
    expect(HOLD_WINDOW.lo).toBeGreaterThan(1)
    expect(rnnValue("holdLo")).toBe(HOLD_WINDOW.lo.toFixed(2))
    expect(rnnValue("holdHi")).toBe(HOLD_WINDOW.hi.toFixed(2))
    // and it is narrow: well under a third of the slider
    expect(HOLD_WINDOW.count).toBeLessThan(0.3 * grid().length)
  })
  it("'vanish' holds up to a g below 1, 'explode' from a g above the hold window's start", () => {
    expect(VANISH_UPTO).toBeLessThan(1)
    expect(grid().filter((g) => g <= VANISH_UPTO!).every((g) => judge(analyze(g)).vanish)).toBe(true)
    expect(EXPLODE_FROM).toBeGreaterThan(HOLD_WINDOW.hi - 0.2)
    expect(analyze(EXPLODE_FROM! - 0.01).grad[FAR]).toBeLessThan(GOALS.explode)
  })
  it("a reading never shows the goal's threshold when the goal is not met (1.54 is not 2.0 times)", () => {
    expect(fRemain(analyze(1.54).grad[FAR])).toBe("1.97 倍")
    expect(judge(analyze(1.54)).explode).toBe(false)
    expect(fRemain(analyze(1.48).grad[FAR])).toBe("1.03 倍")
    expect(fRemain(analyze(1.55).grad[FAR])).toBe("2.26 倍")
    expect(fRemain(0.0998)).toBe("9.98%")
  })
  it("the chart's ceiling holds every value on the slider", () => {
    for (const g of grid()) for (const v of [...analyze(g).kept, ...analyze(g).grad]) expect(v).toBeLessThan(CURVE_Y.max)
  })
  it("vanishing and exploding are never both true, and 'hold' excludes both", () => {
    for (const g of grid()) {
      const j = judge(analyze(g))
      expect(j.vanish && j.explode).toBe(false)
      if (j.hold) expect(j.vanish || j.explode).toBe(false)
    }
  })
  it("the last quiz's g (1.6): the trace is 1.35 times, the recall signal 4.15 times; grows past 1", () => {
    expect(rnnValue("bigG")).toBe("1.60")
    expect(rnnValue("bigKept")).toBe("1.35 倍")
    expect(rnnValue("bigGrad")).toBe("4.15 倍")
  })
})

describe("the words on the page", () => {
  it("formats: percent, times, below the floor", () => {
    expect(fRemain(0.23)).toBe("23%")
    expect(fRemain(0.0098)).toBe("0.98%")
    expect(fRemain(0.00031)).toBe("0.03%")
    expect(fRemain(1e-6)).toBe("不到 0.01%")
    expect(fRemain(1.02)).toBe("1.02 倍")
    expect(fRemain(52.4)).toBe("52 倍")
    expect(fRemain(Number.NaN)).toBe("发散")
    expect(fTick(1e-4)).toBe("10⁻⁴")
    expect(fTick(1)).toBe("1")
    expect(fTick(100)).toBe("10²")
  })
  it("the note speaks for every region and never prints NaN", () => {
    const seen = new Set<string>()
    for (const g of grid()) {
      const n = note(analyze(g))
      seen.add(n.tone)
      expect(n.text).not.toMatch(/NaN|undefined|Infinity/)
    }
    for (const tone of ["bad", "good", "warn"]) expect(seen.has(tone), tone).toBe(true)
  })
  it("the lab renders, and the slider moves the readouts", () => {
    render(<RnnMemoryLab />)
    expect(screen.getAllByText(/0\.1[12]%/).length).toBeGreaterThan(0)
    const slider = screen.getByRole("slider")
    fireEvent.change(slider, { target: { value: String(G_RANGE.max) } })
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
    fireEvent.change(slider, { target: { value: String(G_RANGE.min) } })
    expect(document.body.textContent).toContain("不到 0.01%")
    cleanup()
  })
})
