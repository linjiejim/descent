import { readFileSync } from "node:fs"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { Bpe, BpeTrainer, greedyMerges, hex, mergeChunks, pairStats, splitChunks, tokenCount, utf8 } from "@/engine"
import { ANSWER_LABEL, NEXT_LABEL, TokenizationGameLab, linesAfter, verdict } from "./TokenizationGameLab"
import { TokenizationTypeLab, cut, cutNote } from "./TokenizationTypeLab"
import { BETTER_MERGES, BETTER_ROUND, DEFAULT_TEXT, FACTS, FILM_DATA, MAX_MERGES, PRESETS, ROUNDS, applyMerges, bpeSteps, newTrainer, roundChunks, type Corpus } from "./tokenization-data"

const poems: string[][] = JSON.parse(readFileSync("public/data/corpus/tang-wujue.json", "utf8")).poems
const trained = {} as Record<Corpus, Bpe>

beforeAll(() => {
  for (const c of ["poems", "mixed"] as const) {
    const t = newTrainer(c, poems)
    t.step(MAX_MERGES)
    trained[c] = new Bpe(t.merges)
  }
}, 60000)
afterEach(cleanup)

describe("BPE engine", () => {
  it("splits like GPT-2: the space goes with the word, punctuation is its own chunk", () => {
    expect(splitChunks("a pepper, 12 次")).toEqual(["a", " pepper", ",", " 12", " 次"])
    expect(splitChunks(DEFAULT_TEXT)).toEqual(["床前看月光", "，", "疑是地上霜", "。"])
  })

  it("the incremental trainer learns the same merges as recounting everything", () => {
    const text = "low lower lowest, new newer newest; wide wider widest. 床前看月光，明月光，看明月。".repeat(3)
    const t = new BpeTrainer(text)
    t.step(40)
    let words = splitChunks(text).map((c) => utf8(c))
    t.merges.forEach((m, k) => {
      const counts = new Map<string, number>()
      for (const w of words) for (let i = 0; i + 1 < w.length; i++) counts.set(`${w[i]},${w[i + 1]}`, (counts.get(`${w[i]},${w[i + 1]}`) ?? 0) + 1)
      const top = Math.max(...counts.values())
      expect(counts.get(`${m.left},${m.right}`), `merge ${k}`).toBe(top)
      expect(m.count).toBe(top)
      words = words.map((w) => {
        const out: number[] = []
        for (let i = 0; i < w.length; i++) {
          if (i + 1 < w.length && w[i] === m.left && w[i + 1] === m.right) (out.push(256 + k), i++)
          else out.push(w[i])
        }
        return out
      })
    })
    const bpe = new Bpe(t.merges)
    expect(bpe.encode(text)).toEqual(words.flat())
    expect(bpe.decode(bpe.encode(text))).toBe(text)
  })

  it("any text round-trips, with any number of merges", () => {
    const text = "龘 emoji 🙂 123\n\n  return a+b"
    for (const k of [0, 1, 100, MAX_MERGES]) expect(trained.poems.decode(trained.poems.encode(text, k))).toBe(text)
    expect(trained.poems.encode(text, 0)).toEqual(utf8(text))
  })
})

describe("numbers the lesson quotes", () => {
  it("the default line: 36 byte tokens, 11 with 2000 merges", () => {
    expect(trained.poems.encode(DEFAULT_TEXT, 0).length).toBe(FACTS.poemTokens.at0)
    expect(trained.poems.encode(DEFAULT_TEXT).length).toBe(FACTS.poemTokens.at2000)
    expect(trained.poems.vocabSize).toBe(FACTS.vocabFull)
  })

  it("strawberry and the typo", () => {
    expect(trained.poems.encode("strawberry").length).toBe(FACTS.strawberryPoems)
    expect(cut(trained.mixed, "strawberry", MAX_MERGES).map((t) => t.label)).toEqual(["st", "raw", "berry"])
    expect(FACTS.strawberryMixed).toBe(3)
    expect(trained.mixed.encode("receive").length).toBe(FACTS.receive)
    expect(trained.mixed.encode("recieve").length).toBe(FACTS.recieve)
  })

  it("a rare character stays in pieces and says so", () => {
    const t = cut(trained.poems, "龘", MAX_MERGES)
    expect(t.length).toBeGreaterThan(1)
    expect(t.every((x) => !x.whole)).toBe(true)
    expect(cutNote("龘", t, MAX_MERGES)).toContain("字节")
  })

  it("every preset encodes", () => {
    for (const p of PRESETS) for (const b of [trained.poems, trained.mixed]) expect(b.decode(b.encode(p.text))).toBe(p.text)
  })
})

describe("the film's data", () => {
  it("is what the engine gives", () => {
    const line = cut(trained.poems, DEFAULT_TEXT, MAX_MERGES)
    expect(line.map((t) => ({ id: t.id, text: t.label }))).toEqual(FILM_DATA.line)
    expect(trained.poems.encode("床")).toEqual([FILM_DATA.chuang.id])
    expect(utf8("床").map(hex)).toEqual(FILM_DATA.chuang.bytes)
    expect(cut(trained.poems, FILM_DATA.rare.text, MAX_MERGES).map((t) => t.label)).toEqual(FILM_DATA.rare.pieces)
    for (const toy of [FILM_DATA.toyA, FILM_DATA.toyB]) {
      let word: string[][] = [Array.from(FILM_DATA.newWord)]
      for (const m of greedyMerges(toy.words.map((w) => Array.from(w)), 2)) word = mergeChunks(word, m.a, m.b)
      expect(word[0]).toEqual(toy.cut)
    }
    expect(greedyMerges(FILM_DATA.toyA.words.map((w) => Array.from(w)), 2).map((m) => [m.a, m.b, m.count])).toEqual([["h", "o", 3], ["ho", "p", 3]])
  })
})

describe("the game", () => {
  it("every BPE step of every round merges a pair that occurs at least twice", () => {
    for (const r of ROUNDS) {
      const steps = bpeSteps(r)
      expect(steps.length).toBe(r.k)
      for (const s of steps) expect(s.count).toBeGreaterThanOrEqual(2)
      // no run of three equal symbols: counting with or without overlap is the same
      for (const line of r.lines) expect(line).not.toMatch(/(.)\1\1/)
    }
  })

  it("the text's numbers: round 1 goes 48 → 34", () => {
    expect(tokenCount(roundChunks(ROUNDS[0]))).toBe(48)
    expect(bpeSteps(ROUNDS[0]).at(-1)!.left).toBe(34)
    expect(bpeSteps(ROUNDS[0])[0]).toMatchObject({ a: "青", b: "山", count: 4 })
  })

  it("rounds 3 and 4: 48 → 39 in four merges, 62 → 36 in six", () => {
    for (const [i, from, to] of [[2, 48, 39], [3, 62, 36]] as const) {
      expect(tokenCount(roundChunks(ROUNDS[i]))).toBe(from)
      expect(bpeSteps(ROUNDS[i]).at(-1)!.left).toBe(to)
    }
  })

  it("round 2 has a better order than greedy", () => {
    const r = ROUNDS[BETTER_ROUND]
    expect(applyMerges(r, BETTER_MERGES)).toBe(37)
    expect(bpeSteps(r).at(-1)!.left).toBe(38)
    let chunks = roundChunks(r)
    for (const m of BETTER_MERGES) {
      expect(pairStats(chunks).find((s) => s.a === m.a && s.b === m.b)?.count, `${m.a}+${m.b}`).toBeGreaterThan(0)
      chunks = mergeChunks(chunks, m.a, m.b)
    }
    expect(greedyMerges(roundChunks(r), 1)[0]).toMatchObject({ a: "p", b: "e", count: 6 })
  })

  it("verdict compares the reader with BPE by the same count", () => {
    const steps = bpeSteps(ROUNDS[0])
    const same = steps.map((s) => ({ a: s.a, b: s.b, saved: s.count }))
    expect(verdict(0, same).text).toContain("一样")
    expect(linesAfter(0, same).flat().reduce((n, c) => n + c.length, 0)).toBe(34)
    expect(verdict(1, BETTER_MERGES.map((m, i) => ({ ...m, saved: [5, 3, 3, 3, 3, 4][i] }))).tone).toBe("good")
    expect(verdict(0, []).text).toContain("34")
  })

  it("play a round: no answer before handing in, then the comparison; the next round has a new corpus", () => {
    const { container } = render(<TokenizationGameLab />)
    expect(container.querySelector("table")).toBeNull()
    for (let i = 0; i < ROUNDS[0].k; i++) fireEvent.click(container.querySelector("button[data-chip]")!)
    expect(container.querySelector("table")).not.toBeNull()
    fireEvent.click(screen.getByRole("button", { name: NEXT_LABEL }))
    expect(container.querySelector("table")).toBeNull()
    expect(container.textContent).toContain("peter".slice(0, 1))
    fireEvent.click(screen.getByRole("button", { name: ANSWER_LABEL }))
    expect(within(container.querySelector("table")!).getAllByRole("row")).toHaveLength(ROUNDS[1].k + 1)
  })

  it("keyboard: one tab stop, arrows move it", () => {
    const { container } = render(<TokenizationGameLab />)
    const chips = () => [...container.querySelectorAll<HTMLButtonElement>("button[data-chip]")]
    expect(chips().filter((c) => c.tabIndex === 0)).toHaveLength(1)
    chips()[0].focus()
    fireEvent.keyDown(chips()[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(chips()[1])
  })
})

describe("the lab", () => {
  it("trains in the page and cuts what is typed", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ poems })))
    render(<TokenizationTypeLab />)
    await waitFor(() => expect(screen.getByRole("list", { name: "切出来的 token" }).children).toHaveLength(FACTS.poemTokens.at2000), { timeout: 30000 })
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "strawberry" } })
    expect(screen.getByRole("list", { name: "切出来的 token" }).children).toHaveLength(FACTS.strawberryPoems)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } })
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
    vi.unstubAllGlobals()
  }, 40000)
})
