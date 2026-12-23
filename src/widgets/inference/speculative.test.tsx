/** Speculative sampling leaves the distribution alone; the other two rules do not. Plus the quoted numbers. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { rng } from "../../engine/rng"
import { loadWeights } from "../../engine/serialize"
import { makePlayModel, type Corpus } from "../start/play-model"
import { MAX_DRAFT, MAX_LEN, RULES, distance, firstCharExact, firstCharShares, keepChance, percent, writeRound, gptDrafter, round, tableDrafter, tally, targetProbs, extend } from "./speculative-core"
import data from "./speculative-numbers.json"
import { TEXT_NUMBERS } from "./SpeculativeNum"

const ROOT = path.resolve(__dirname, "../../..")
const read = (p: string) => {
  const b = fs.readFileSync(path.join(ROOT, p))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const play = makePlayModel(read("public/data/start/tang-wujue-gpt.bin"), corpus)
const draft = loadWeights(read("public/data/inference/speculative-draft.bin"))
const drafters = { table: tableDrafter(play), gpt: gptDrafter(draft.model) }
const ids = [play.nl, ...play.tok.encode("春风")]

describe("inference/speculative", () => {
  it("the draft model reads the same vocabulary", () => {
    expect(draft.tokenizer!.chars).toEqual(play.tok.chars)
  })

  it("computes the film decision before rounding either probability", () => {
    const r = round(play.model, drafters.gpt, ids, 3, rng(data.example.seed))
    const g = r.guesses[1]
    expect(play.tok.chars[g.id]).toBe("耿")
    expect(keepChance(g)).toBeCloseTo(0.1147065, 6)
    expect([percent(g.p, 4), percent(g.q, 4), percent(keepChance(g))]).toEqual(["0.0224%", "0.1953%", "11.5%"])
    expect(g.kept).toBe(false)
  })

  it("labels all three shares and preserves mass for tokens the table never proposes", () => {
    const p = targetProbs(play.model, ids, 1)[0]
    const q = drafters.table(ids)
    const shares = firstCharShares(p, q, "paper", 10000, 3)
    const i = play.tok.encode("吹")[0]
    expect([p[i], shares[i], q[i]].map((x) => percent(x))).toEqual(["6.2%", "6.3%", "7.1%"])
    const missing = q.findIndex((x, j) => x === 0 && p[j] > 0)
    expect(missing).toBeGreaterThanOrEqual(0)
    expect(firstCharExact(p, q, "paper")[missing]).toBeCloseTo(p[missing], 8)
    expect(distance(p, firstCharExact(p, q, "fromP"))).toBeCloseTo(0.19794, 5)
  })

  it("marks both replacement and bonus outputs past the stop as unwritten", () => {
    for (const seed of [1, 2]) {
      const random = rng(seed)
      let ctx = ids
      for (;;) {
        const step = round(play.model, drafters.gpt, ctx, 3, random)
        const e = writeRound(play, ctx, step)
        if (e.done) {
          expect(step.extra?.from).toBe(seed === 1 ? "refused" : "bonus")
          expect(e).toMatchObject({ added: 2, stop: "已写到换行", truncated: true })
          expect(e.ids.slice(ctx.length)).toEqual(play.tok.encode("。\n"))
          break
        }
        ctx = e.ids
      }
    }
    const step = round(play.model, drafters.gpt, ids, 3, rng(data.example.seed))
    expect(writeRound(play, Array(MAX_LEN).fill(ids[1]), step)).toMatchObject({ added: 1, stop: "已达到长度上限", truncated: true })
  })

  it("one character: the paper rule gives p back exactly, the other two do not", () => {
    const p = targetProbs(play.model, ids, 1)[0]
    expect(distance(p, play.model.nextTokenProbs(ids))).toBeLessThan(1e-5)
    for (const d of ["table", "gpt"] as const) {
      const q = drafters[d](ids)
      expect(distance(p, firstCharExact(p, q, "paper"))).toBeLessThan(1e-4)
      for (const rule of RULES.slice(1)) expect(distance(p, firstCharExact(p, q, rule))).toBeGreaterThan(0.1)
    }
  })

  /* Many real runs of the whole algorithm (both rounds' cases: kept, refused, bonus) against writing one at a time. */
  it("two characters drawn many times match the product of the large model's probabilities", () => {
    const memo = new Map<string, Float32Array>()
    const next = (ctx: number[]) => {
      const key = ctx.join(",")
      let p = memo.get(key)
      if (!p) memo.set(key, (p = play.model.nextTokenProbs(ctx)))
      return p
    }
    const p1 = next(ids)
    const tops = Array.from(p1.keys()).sort((a, b) => p1[b] - p1[a]).slice(0, 3)
    const pairs = tops.map((a) => {
      const p2 = next([...ids, a])
      const b = Array.from(p2.keys()).sort((x, y) => p2[y] - p2[x])[0]
      return { a, b, exact: p1[a] * p2[b] }
    })
    const N = 6000
    const random = rng(9)
    const firsts = new Map<number, number>()
    const hits = pairs.map(() => 0)
    for (let i = 0; i < N; i++) {
      let text = [...ids]
      while (text.length < ids.length + 2) text = extend(play, text, round(play.model, drafters.table, text, 2, random).out).ids
      const [a, b] = text.slice(ids.length)
      firsts.set(a, (firsts.get(a) ?? 0) + 1)
      pairs.forEach((q, j) => (hits[j] += q.a === a && q.b === b ? 1 : 0))
    }
    for (const a of tops) expect(Math.abs((firsts.get(a) ?? 0) / N - p1[a])).toBeLessThan(5 * Math.sqrt((p1[a] * (1 - p1[a])) / N))
    pairs.forEach((q, j) => expect(Math.abs(hits[j] / N - q.exact)).toBeLessThan(5 * Math.sqrt((q.exact * (1 - q.exact)) / N)))
  }, 240_000)

  it("a round stays inside the context and never gives NaN at either end of the slider", () => {
    for (const k of [1, MAX_DRAFT])
      for (const d of ["table", "gpt"] as const) {
        const r = round(play.model, drafters[d], ids, k, rng(2))
        expect(r.out.length).toBeGreaterThanOrEqual(1)
        expect(r.out.length).toBeLessThanOrEqual(k + 1)
        r.guesses.forEach((g) => expect(Number.isFinite(g.p / g.q)).toBe(true))
      }
  })

  it("the quoted counts are what the script computes", () => {
    const t = tally(play, drafters.gpt, 3, "春风", 200)
    const row = data.speed.find((r) => r.drafter === "gpt" && r.k === 3)!
    expect([t.chars, t.calls, t.kept]).toEqual([row.chars, row.calls, row.kept])
    expect(t.guesses).toBe(row.guesses)
    for (const r of data.speed.filter((r) => r.k === 3)) {
      expect(r.guesses).toBeLessThan(r.calls * r.k)
      expect(r.accept).toBeCloseTo(r.kept / r.guesses, 3)
      expect(r.drafter === "gpt" ? TEXT_NUMBERS.acceptGpt : TEXT_NUMBERS.acceptTable).toBe(percent(r.kept / r.guesses, 0))
    }
    expect(TEXT_NUMBERS.gpt3).toBe("2.11")
  }, 240_000)
})
