// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import { rng } from "@/engine"
import { getBatch } from "@/engine/data"
import { makePlayModel, type PlayModel } from "../start/play-model"
import { cosine, hits, makeLesson, makeRound, ranking, roundChar, rowOf, run, POOL_MIN, SENTENCE, type Lesson } from "./embedding-table"
import { TABLE_DATA } from "./embedding-table-data"
import { computeData } from "./embedding-table-stats"
import { note } from "./EmbeddingTableGuessLab"

let play: PlayModel
let l: Lesson

beforeAll(() => {
  const b = readFileSync("public/data/start/tang-wujue-gpt.bin")
  play = makePlayModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, JSON.parse(readFileSync("public/data/corpus/tang-wujue.json", "utf8")))
  l = makeLesson(play)
})
afterEach(cleanup)

describe("向量表: the numbers the text and film quote", () => {
  it("embedding-table-data.ts is current", () => {
    expect(computeData(play)).toEqual(TABLE_DATA)
  })

  it("the table is vocabulary × width, about seven tenths of the parameters", () => {
    expect([l.table.V, l.table.C]).toEqual([3590, 64])
    expect(TABLE_DATA.tableParams).toBe(3590 * 64)
    expect(TABLE_DATA.params).toBe(331904)
    expect(TABLE_DATA.sharePct).toBe(69)
  })

  it("looking a row up is a one-hot vector times the table", () => {
    const i = play.tok.encode("床")[0]
    const oneHot = Float32Array.from({ length: l.table.V }, (_, j) => (j === i ? 1 : 0))
    const product = Array.from({ length: l.table.C }, (_, c) => oneHot.reduce((s, x, j) => s + x * l.table.data[j * l.table.C + c], 0))
    expect(Float32Array.from(product)).toEqual(rowOf(l.table, i))
  })

  it("a score is the last vector dotted with the token's row", () => {
    const ids = run(play, "original", 1).ids
    const { trace, logits } = play.model.forward(ids, 1, ids.length, { trace: true, lastOnly: true })
    const h = trace!.final
    expect(h.length).toBe(l.table.C)
    for (const s of run(play, "original", 1).top) expect(rowOf(l.table, s.id).reduce((a, x, k) => a + x * h[k], 0)).toBeCloseTo(logits.data[s.id], 4)
  })

  it("the sentence is the course's and every character has a row", () => {
    expect(TABLE_DATA.sentence.map((s) => s.ch).join("")).toBe(SENTENCE)
  })
})

describe("向量表: renumbering", () => {
  it("moving the rows with the numbers changes no score, whatever the shuffle", () => {
    for (const seed of [1, 2, 3]) {
      const r = run(play, "moved", seed)
      expect(r.changed).toBe(0)
      expect(r.text).toBe(run(play, "original", seed).text)
      expect(r.top.map((s) => [s.ch, s.score])).toEqual(run(play, "original", seed).top.map((s) => [s.ch, s.score]))
      expect(r.ids).not.toEqual(run(play, "original", seed).ids)
    }
  })

  it("renumbering without moving the rows changes nearly every score", () => {
    for (const seed of [1, 2, 3]) expect(run(play, "ids-only", seed).changed).toBeGreaterThan(3500)
  })

  it("leaves the shared model as it was", () => {
    const before = Array.from(play.model.wte.data.slice(0, 640))
    run(play, "moved", 5)
    expect(Array.from(play.model.wte.data.slice(0, 640))).toEqual(before)
  })
})

describe("向量表: the guessing game", () => {
  it("draws from characters seen at least POOL_MIN times, and 月 opens", () => {
    expect(l.pool.length).toBe(TABLE_DATA.pool)
    for (const c of l.pool) expect(l.counts.train.get(c)!).toBeGreaterThanOrEqual(POOL_MIN)
    expect(roundChar(l, 0)).toBe("月")
    expect(new Set(Array.from({ length: l.pool.length }, (_, n) => roundChar(l, n))).size).toBe(l.pool.length)
  })

  it("every round has six different candidates, the three nearest among them", () => {
    for (let n = 0; n < l.pool.length; n++) {
      const r = makeRound(l, roundChar(l, n))
      expect(new Set(r.choices.map((c) => c.ch)).size).toBe(6)
      expect(r.choices.map((c) => c.ch)).not.toContain(r.ch)
      expect(r.choices.filter((c) => r.answer.includes(c.ch)).map((c) => c.rank).sort()).toEqual([1, 2, 3])
      expect(hits(r, r.answer)).toBe(3)
    }
  })

  it("never-seen characters end up with nearly the same row, and the page says so", () => {
    const never = TABLE_DATA.never
    expect(never.count).toBeGreaterThan(50)
    expect(never.lowest).toBeGreaterThan(0.99)
    expect(never.near.every((n) => n.cos > 0.99)).toBe(true)
    const r = makeRound(l, never.example)
    expect(note(l, r, r.answer, false).text).toContain("一次都没出现")
    // before training their rows were unrelated
    expect(ranking(l.initial, l.initial.id.get(never.example)!)[0].cos).toBeLessThan(0.6)
  })

  it("the output side gives every row a gradient, and never-seen rows nearly one direction", () => {
    const { model } = makePlayModel(toBuffer(readFileSync("public/data/start/tang-wujue-gpt.bin")), { count: 0, poems: [] })
    const T = model.config.blockSize
    const data = Int32Array.from(play.tok.encode(play.corpus.poems.slice(0, 40).map((p) => p[2] + "\n").join("")))
    const { x, y } = getBatch(data, 4, T, rng(1))
    model.forward(x, 4, T, { targets: y }).loss!.backward()
    const g = model.wte.grad!
    const C = model.config.nEmbd
    const row = (i: number) => g.subarray(i * C, i * C + C)
    for (let i = 0; i < play.tok.vocabSize; i++) expect(row(i).some((v) => v !== 0)).toBe(true)
    const [a, b] = l.table.chars.filter((c) => !/[，。\n]/.test(c) && !l.counts.train.get(c)).map((c) => play.tok.encode(c)[0]).filter((i) => !x.includes(i))
    const dot = (u: Float32Array, v: Float32Array) => u.reduce((s, q, k) => s + q * v[k], 0)
    expect(dot(row(a), row(b)) / Math.sqrt(dot(row(a), row(a)) * dot(row(b), row(b)))).toBeGreaterThan(0.99)
    expect(cosine(l.table, a, b)).toBeGreaterThan(0.99)
  })
})

const toBuffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer

describe("向量表: the experiments on the page", () => {
  it("play a round and renumber without NaN or undefined", async () => {
    globalThis.fetch = (async (url: string) => {
      const b = readFileSync(`public${url}`)
      return { ok: true, arrayBuffer: async () => toBuffer(b), json: async () => JSON.parse(b.toString("utf8")) }
    }) as unknown as typeof fetch
    const { EmbeddingTableGuessLab } = await import("./EmbeddingTableGuessLab")
    const { EmbeddingTableShuffleLab } = await import("./EmbeddingTableShuffleLab")
    const { container } = render(
      <>
        <EmbeddingTableGuessLab />
        <EmbeddingTableShuffleLab />
      </>,
    )
    for (const btn of screen.getAllByRole("button", { name: /载入模型和诗集/ })) fireEvent.click(btn)
    await screen.findByText(/哪 3 个字的行/)
    const round = makeRound(l, "月")
    expect(container.textContent).not.toContain("表里第几近")
    for (const c of round.answer) fireEvent.click(screen.getByRole("button", { name: c }))
    fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
    expect(container.textContent).toContain("这一局你中了 3 个")
    fireEvent.click(screen.getByRole("radio", { name: "训练前" }))
    expect(container.textContent).toContain("训练前这张表是随机数")
    fireEvent.click(screen.getByRole("button", { name: "看一个训练里没出现过的字" }))
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(container.textContent).toContain("一次都没出现")
    fireEvent.change(screen.getByRole("textbox", { name: "自己输入一个字" }), { target: { value: "春" } })
    expect(container.textContent).toContain("「春」")
    fireEvent.click(screen.getByRole("button", { name: "换一局" }))
    fireEvent.click(await screen.findByRole("radio", { name: "打乱，行跟着搬" }))
    expect(container.textContent).toContain("有 0 个和原来不一样")
    fireEvent.click(screen.getByRole("radio", { name: "只改编号，表不动" }))
    fireEvent.click(screen.getByRole("button", { name: "换一种打乱" }))
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  }, 60_000)
})
