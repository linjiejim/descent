import { readFileSync } from "node:fs"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { attentionHead, dot, loadWeights, ropeDot, rotate2, type Mat, type Vec } from "@/engine"
import { ANSWER_LABEL, LAB_TITLE, NEXT_LABEL, PICK_LABEL, PositionBlindLab, SAME, play, verdict } from "./PositionBlindLab"
import { K, PositionRopeLab, Q, SHIFT_LABEL, START, STARTS, dotAt, f3, rad } from "./PositionRopeLab"
import { UNK, encode, type Models } from "./position-model"
import { ROUNDS, shuffled } from "./position-rounds"

const read = (name: string) => {
  const b = readFileSync(`public/data/tokens/position/${name}.bin`)
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}
let models: Models
beforeAll(() => {
  models = Object.fromEntries(["1-pos", "1-nopos", "2-pos", "2-nopos"].map((k) => [k, loadWeights(read(k.replace("-", "l-")))])) as Models
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("the four models differ only as the page says", () => {
  it("same shape and vocabulary; the no-position table is all zeros", () => {
    for (const layers of [1, 2] as const) {
      const a = models[`${layers}-pos`]
      const b = models[`${layers}-nopos`]
      expect(a.model.config).toEqual(b.model.config)
      expect(a.model.config).toMatchObject({ nLayer: layers, nHead: 4, nEmbd: 48, blockSize: 32, vocabSize: 2000 })
      expect(a.tokenizer!.chars).toEqual(b.tokenizer!.chars)
      expect(b.model.wpe.data.every((x) => x === 0)).toBe(true)
      expect(a.model.wpe.data.some((x) => x !== 0)).toBe(true)
      expect(a.header.meta).toMatchObject({ seed: 1337, steps: 1500 })
    }
    expect(encode(models["1-pos"], "粧")).toEqual(encode(models["1-pos"], UNK))
  })
})

describe("the rounds of the blind test", () => {
  it("shuffles everything but the last character", () => {
    for (const r of ROUNDS) {
      const s = shuffled(r.text, r.seed)
      expect(s).not.toBe(r.text)
      expect(s.slice(-1)).toBe(r.text.slice(-1))
      expect([...s].sort()).toEqual([...r.text].sort())
    }
    expect(ROUNDS[0].text).toBe("床前看月光，疑是地上")
  })

  it("one layer: without position vectors nothing moves; with them something visibly does", () => {
    ROUNDS.forEach((r, i) => {
      if (r.layers !== 1) return
      const p = play(models, i)
      const pos = p.sides.find((s) => s.kind === "pos")!
      const none = p.sides.find((s) => s.kind === "nopos")!
      expect(none.moved).toBeLessThan(SAME)
      expect(none.after.map((n) => [n.ch, n.p.toFixed(3)])).toEqual(none.before.map((n) => [n.ch, n.p.toFixed(3)]))
      expect(pos.moved).toBeGreaterThan(0.1)
      expect(pos.after.map((n) => `${n.ch}${(n.p * 100).toFixed(1)}`)).not.toEqual(pos.before.map((n) => `${n.ch}${(n.p * 100).toFixed(1)}`))
    })
  })

  it("two layers: the causal mask lets some order through, so both move", () => {
    ROUNDS.forEach((r, i) => {
      if (r.layers !== 2) return
      for (const s of play(models, i).sides) expect(s.moved).toBeGreaterThan(0.2)
      expect(verdict(i, play(models, i), null).text).toContain("分不出来")
    })
  })

  it("the reader can judge, ask for the answer, and go on to another line", async () => {
    vi.stubGlobal("fetch", async (u: string) => ({ ok: true, status: 200, arrayBuffer: async () => read(u.split("/").pop()!.replace(".bin", "")) }))
    render(<PositionBlindLab />)
    expect(screen.getByText(LAB_TITLE)).toBeTruthy()
    const jia = await screen.findByRole("button", { name: PICK_LABEL[0] })
    await vi.waitFor(() => expect(jia).toHaveProperty("disabled", false))
    expect(screen.queryByText("不带位置向量")).toBeNull()
    fireEvent.click(jia)
    expect(screen.getByText(/判断对了/)).toBeTruthy()
    expect(screen.getByText("判对 1 / 1")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: NEXT_LABEL }))
    expect(screen.queryByText("不带位置向量")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: ANSWER_LABEL }))
    expect(screen.getByText("不带位置向量")).toBeTruthy()
    expect(screen.getByText("判对 1 / 1")).toBeTruthy()
  })
})

describe("RoPE in two dimensions", () => {
  it("the dot product depends on n − m only", () => {
    for (const deg of [5, 30, 90]) {
      const base = dotAt(0, 2, deg)
      for (const s of [1, 7, 100, 5000]) expect(dotAt(s, s + 2, deg)).toBeCloseTo(base, 9)
      expect(dotAt(0, 3, deg)).not.toBeCloseTo(base, 3)
    }
    // one pair of dimensions repeats every full turn: offsets 12 apart at 30° look the same
    expect(dotAt(0, 14, 30)).toBeCloseTo(dotAt(0, 2, 30), 9)
  })

  it("rotation keeps the length, and the dot is that of the added angle", () => {
    const q = rotate2([3, 4], rad(37))
    expect(Math.hypot(...q)).toBeCloseTo(5, 12)
    expect(ropeDot(Q, K, START.m, START.n, rad(START.deg))).toBeCloseTo(Math.cos(Math.atan2(0.6, 0.8) + rad(60)), 12)
    expect(dot(Q, K)).toBe(0.8)
  })

  it("moving both leaves the readout alone", () => {
    render(<PositionRopeLab />)
    const before = document.querySelector("tbody")!.textContent
    const value = f3(dotAt(START.m, START.n, START.deg))
    expect(screen.getAllByText(value).length).toBeGreaterThan(STARTS.length - 1)
    fireEvent.click(screen.getByRole("button", { name: SHIFT_LABEL }))
    expect(document.querySelector("tbody")!.textContent).toBe(before)
    expect(screen.getByText(/查询在第 6 位，键在第 8 位/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
  })
})

describe("attention with no mask and no position", () => {
  const xs: Vec[] = [[1, 0], [0, 1], [1, 1]]
  const W: Mat = [[1, 0.5], [-0.3, 1]]
  // no mask: every position sees every position, so each is computed with itself moved to the end
  const all = (v: Vec[]) => v.map((_, t) => attentionHead([...v.filter((_, i) => i !== t), v[t]], W, W, W).out)

  it("shuffling the inputs shuffles the outputs the same way", () => {
    const a = all(xs)
    const b = all([xs[2], xs[0], xs[1]])
    ;[2, 0, 1].forEach((from, to) => b[to].forEach((x, d) => expect(x).toBeCloseTo(a[from][d], 12)))
  })
})
