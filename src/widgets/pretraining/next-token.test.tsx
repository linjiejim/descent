/** The numbers of pretraining/next-token, recomputed from the shipped model, and the game's controls. */
import fs from "node:fs"
import path from "node:path"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { rng } from "@/engine"
import { makePlayModel, type Corpus } from "../start/play-model"
import { SEED, VAL_POEMS, trainingText } from "../../../scripts/data/start/train-play"
import { ASKED, BLOCK, CHOICES, HELD_OUT, KINDS, SPLIT_SEED, UNIFORM_BITS, WORST_BITS, choices, fromShares, gamePoems, guessBits, kindOf, split, trainCounts } from "./next-token-core"
import { pct } from "./next-token-format"
import { NEXT_TOKEN } from "./next-token-numbers"
import { computeNumbers } from "./next-token-stats"
import { NextTokenKindsLab } from "./NextTokenKindsLab"

const ROOT = path.resolve(__dirname, "../../..")
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)

afterEach(cleanup)

describe("pretraining/next-token", () => {
  it("holds out exactly the poems the model never trained on", () => {
    expect(SPLIT_SEED).toBe(SEED)
    expect(HELD_OUT).toBe(VAL_POEMS)
    const { order } = trainingText(corpus)
    expect(split(corpus.poems.length).held).toEqual(order.slice(-VAL_POEMS))
  })

  it("the committed numbers are what the model gives today", () => {
    const now = computeNumbers(play, corpus)
    expect(JSON.parse(JSON.stringify(now))).toEqual(NEXT_TOKEN)
  }, 60_000)

  it("sorts all 24 × 366 blanks into the six kinds", () => {
    const counts = trainCounts(corpus)
    const chars = Array.from("床前看月光，疑是地上霜。举头望山月，低头思故乡。")
    expect(kindOf(chars, 5, counts)).toBe("mark")
    expect(kindOf(chars, 22, counts)).toBe("rhyme")
    expect(kindOf(chars, 0, counts)).toBe("first")
    // 头 under 头 is the same character, so not a 同类 pair; 低 starts its line
    expect(kindOf(chars, 19, counts)).not.toBe("pair")
    expect(KINDS.reduce((n, k) => n + NEXT_TOKEN.evaluation.kinds[k.kind].n, 0)).toBe(24 * HELD_OUT)
  })

  it("a game blank: six different choices with the true one among them, the same every time", () => {
    const counts = trainCounts(corpus)
    const poems = gamePoems(corpus.poems, counts)
    expect(poems.length).toBe(NEXT_TOKEN.game.poems)
    const held = new Set(split(corpus.poems.length).held)
    for (const i of poems) {
      expect(held.has(i)).toBe(true)
      for (const k of ASKED) {
        const c = choices(corpus.poems, counts, i, k)
        expect(new Set(c).size).toBe(CHOICES)
        expect(c).toContain(Array.from(corpus.poems[i][2])[k])
        expect(choices(corpus.poems, counts, i, k)).toEqual(c)
        // all six from one fixed block of the frequency ranking, so the ranks alone don't point at the answer
        expect(new Set(c.map((ch) => Math.floor(counts.rank.get(ch)! / BLOCK))).size).toBe(1)
      }
    }
  })

  it("scoring never gives infinity or NaN, whatever the shares", () => {
    expect(guessBits(fromShares([0, 0, 0, 0, 0, 0]), 2)).toBeCloseTo(UNIFORM_BITS, 10)
    expect(guessBits(fromShares([20, 0, 0, 0, 0, 0]), 1)).toBeCloseTo(WORST_BITS, 10)
    expect(WORST_BITS).toBeCloseTo(Math.log2(600), 10)
    const r = rng(9)
    for (let t = 0; t < 200; t++) {
      const bits = guessBits(fromShares(Array.from({ length: 6 }, () => r.int(21))), r.int(6))
      expect(Number.isFinite(bits)).toBe(true)
      expect(bits).toBeGreaterThanOrEqual(0)
    }
  })

  it("writes small and large percentages so they can be read", () => {
    expect([pct(0.0020161), pct(0.99127), pct(0.13315), pct(0.0587)]).toEqual(["0.20%", "99.1%", "13%", "5.9%"])
  })

  it("the second experiment walks every kind and every example", () => {
    render(<NextTokenKindsLab />)
    for (const k of KINDS) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${k.name}`) }))
      for (let i = 0; i < 12; i++) fireEvent.click(screen.getByRole("button", { name: "换一个例子" }))
    }
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
  })
})
