/**
 * representations/embeddings: the numbers the text, the experiments and the film quote, against the stored vectors
 * (public/data/representations/char-vectors.json, from scripts/data/representations/train_char_vectors.py): the page's
 * arithmetic reproduces the script's report, the untrained vectors are the same random draws, the text's numbers are
 * the data's, and the experiments survive every control. Facts: docs/facts/representations/embeddings.md.
 */
import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { analogy, cosOf, neighbours, offsetVec, pcaMap, rankOf, report, row, size, questions, type CharVecDoc } from "./charvec"
import { embValue } from "./EmbNumbers"
import { f2 } from "./format"
import { GRID_CHARS, SNAPSHOT_EPOCHS, blockMeans, gridCos, gridIndex } from "./filmdata"
import { EMBED_NUMBERS as N } from "./numbers"
import { LAB_TITLE as NEAR_TITLE, MAP_SHOWN, NearLabView, PICKS, note as nearNote } from "./NearLab"
import { LAB_TITLE as PLUS_TITLE, PICKED, PlusLabView, answer, note as plusNote } from "./PlusLab"
import { loadedFrom } from "./useCharVec"

afterEach(cleanup)

const doc = JSON.parse(readFileSync("public/data/representations/char-vectors.json", "utf8")) as CharVecDoc
const loaded = loadedFrom(doc)
const T = loaded.trained
const U0 = loaded.untrained
const id = (ch: string) => T.index.get(ch)!
const near = (t: typeof T, ch: string, k: number) => neighbours(t, id(ch), k).map((h) => [h.ch, f2(h.cos)] as const)
const pythonRound = (v: number) => f2(v) // the script rounds to two decimals; the same digits, but compare numerically
const close = (a: string, b: number) => expect(Math.abs(Number(a.replace("−", "-")) - b)).toBeLessThanOrEqual(0.0101)

describe("the stored vectors", () => {
  it("3048 characters × 64 numbers, every row of length 1", () => {
    expect(size(T)).toBe(N.vocab)
    expect(T.dim).toBe(64)
    for (const i of [0, 1, 100, 1000, 3047]) expect(Math.abs(cosOf(T, i, i) - 1)).toBeLessThan(0.01)
    for (let i = 0; i < size(U0); i += 97) expect(Math.abs(cosOf(U0, i, i) - 1)).toBeLessThan(1e-9)
  })

  it("the corpus counts: 17590 poems, 126096 lines, 630480 characters, 172 万 pairs, 16830 steps", () => {
    expect([N.poems, N.lines, N.chars, N.pairs, N.steps, N.stepsPerEpoch * N.epochs]).toEqual([17590, 126096, 630480, 1723282, 16830, 16830])
    expect(embValue("pairs")).toBe("172 万")
    expect(embValue("chars")).toBe("63 万")
    expect(N.numbers).toBe(2 * 3048 * 64)
    expect(embValue("numbers")).toBe("39 万")
  })

  it("the first loss is a uniform guess over 3048 characters: ln 3048 = 8.02; the last epoch averages 6.30", () => {
    expect(Math.log(N.vocab)).toBeCloseTo(N.firstLoss, 3)
    expect(f2(Math.log(N.vocab))).toBe("8.02")
    expect(f2(N.lastLoss)).toBe("6.30")
    expect(N.epochLosses).toHaveLength(10)
    for (let i = 1; i < 10; i++) expect(N.epochLosses[i]).toBeLessThan(N.epochLosses[i - 1])
    expect(N.epochLosses[9]).toBe(N.lastLoss)
    expect(N.lastLoss).toBeGreaterThan(0)
  })
})

describe("what the page computes is what the script reported", () => {
  const r = report(doc, T)
  it("304 questions, 20 right, 27 by the nearest character of 丙, 10 both, median rank 96", () => {
    expect(questions(doc)).toHaveLength(304)
    expect(r.questions).toBe(doc.report.questions)
    expect(r.right).toBe(doc.report.right)
    expect(r.rightKeepingInputs).toBe(doc.report.rightKeepingInputs)
    expect(r.topKeepingInputs).toEqual(doc.report.topKeepingInputs)
    expect(r.nearestOfThird).toBe(doc.report.nearestOfThird)
    expect(r.bothRight).toBe(doc.report.bothRight)
    expect(r.medianRank).toBe(doc.report.medianRank)
    expect(r.byGroup).toEqual(doc.report.byGroup)
    expect(r.offsetCosMean).toBeCloseTo(doc.report.offsetCosMean, 3)
    expect([r.questions, r.right, r.nearestOfThird, r.bothRight, r.medianRank]).toEqual([N.questions, N.right, N.nearestOfThird, N.bothRight, N.medianRank])
    expect([r.questions, r.right]).toEqual([304, 20])
    expect(embValue("rightPct")).toBe("7%")
  })

  it("the other four seeds: the right count stays in 17 to 22, the nearest of 丙 in 18 to 42", () => {
    const seeds = [doc.report, ...doc.otherSeeds]
    expect(seeds).toHaveLength(5)
    expect(Math.min(...seeds.map((s) => s.right))).toBe(N.rightRange[0])
    expect(Math.max(...seeds.map((s) => s.right))).toBe(N.rightRange[1])
    expect(Math.min(...seeds.map((s) => s.nearestOfThird))).toBe(N.nearestRange[0])
    expect(Math.max(...seeds.map((s) => s.nearestOfThird))).toBe(N.nearestRange[1])
    expect(embValue("rightRange")).toBe("17 到 22")
    expect(embValue("nearestRange")).toBe("18 到 42")
    for (const s of doc.otherSeeds) expect(s.eastNearest).toBe("西")
  })

  it("keeping the question's own characters in, the first answer is never 丁: 乙 or 丙 almost every time", () => {
    expect(doc.report.rightKeepingInputs).toBe(0)
    expect(doc.report.topKeepingInputs["丙"] + doc.report.topKeepingInputs["乙"] + (doc.report.topKeepingInputs["别的字"] ?? 0)).toBe(304)
  })

  it("the groups of questions are the ones written down, and add up", () => {
    expect(Object.keys(doc.analogies)).toHaveLength(7)
    const g = Object.values(doc.report.byGroup)
    expect(g.reduce((s, x) => s + x.n, 0)).toBe(304)
    expect(g.reduce((s, x) => s + x.right, 0)).toBe(20)
  })

  it("the offsets 乙 − 甲 and 丁 − 丙 are only barely more alike than random characters", () => {
    expect(doc.randomOffsets.mean).toBeLessThan(0.01)
    expect(doc.report.offsetCosMean).toBeLessThan(0.05)
  })
})

describe("the numbers the text quotes are the data's", () => {
  it("neighbours after training, as numbers.ts has them (top 8 of 6 characters)", () => {
    for (const ch of "春山酒东三愁") {
      const got = neighbours(T, id(ch), 8)
      expect(got.map((h) => h.ch)).toEqual(N.neighbours[ch as keyof typeof N.neighbours].after.map(([c]) => c))
      got.forEach((h, i) => close(f2(h.cos), N.neighbours[ch as keyof typeof N.neighbours].after[i][1]))
    }
  })

  it("neighbours before training: the page's random draws are the script's (same characters, same cosines)", () => {
    for (const ch of "春山酒东三愁") {
      const got = neighbours(U0, id(ch), 8)
      expect(got.map((h) => h.ch)).toEqual(N.neighbours[ch as keyof typeof N.neighbours].before.map(([c]) => c))
      got.forEach((h, i) => close(f2(h.cos), N.neighbours[ch as keyof typeof N.neighbours].before[i][1]))
    }
  })

  it("春 and 秋: cosine −0.06 before, 0.62 after; 东 and 西: 0.12 and 0.79", () => {
    close(f2(cosOf(U0, id("春"), id("秋"))), N.pairCos.before["春秋"])
    close(f2(cosOf(T, id("春"), id("秋"))), N.pairCos.after["春秋"])
    expect(embValue("springAutumnBefore")).toBe("−0.06")
    expect(embValue("springAutumnAfter")).toBe("0.62")
    expect(f2(cosOf(U0, id("春"), id("秋")))).toBe("−0.06")
    expect(f2(cosOf(T, id("春"), id("秋")))).toBe("0.62")
    expect(near(T, "东", 1)[0][0]).toBe("西")
    expect(embValue("eastNear")).toBe("西")
  })

  it("the named neighbours: 春 → 秋 梅 莺, 山 → 峰 岳 林, 酒 → 酿 醉 樽 are among the nearest eight", () => {
    const has = (ch: string, want: string) => {
      const got = neighbours(T, id(ch), 8).map((h) => h.ch)
      for (const w of want) expect(got, `${ch} → ${w}`).toContain(w)
    }
    has("春", "秋梅莺")
    has("山", "峰岳林")
    has("酒", "酿醉樽")
    expect(embValue("springAfter")).toBe("秋蓝梅萋莺")
    expect(embValue("wineAfter")).toBe("桮酝酿醉樽")
    expect(embValue("mountainAfter")).toBe("岑峰岳林坡")
  })

  it("before training the nearest of 春 is a stranger, and not by much more than chance", () => {
    expect(embValue("springBefore")).toBe("脂淮枪烬馥")
    expect(Number(embValue("springBeforeCos"))).toBeLessThan(Number(embValue("springAfterCos")))
  })

  it("东 : 西 :: 南 : 北 — 北 ranks 31st; 来 : 去 :: 出 : 入 — 入 first; 朝暮早晚 — 晚 first", () => {
    const rank = (q: string) => {
      const [a, b, c, d] = Array.from(q).map(id)
      return rankOf(T, a, b, c, d, true)
    }
    expect(rank("东西南北")).toBe(31)
    expect(embValue("eastWestRank")).toBe("31")
    expect(rank("来去出入")).toBe(1)
    expect(rank("朝暮早晚")).toBe(1)
    for (const q of PICKED) {
      const [a, b, c] = Array.from(q).map(id)
      const top = analogy(T, a, b, c, true, 6)
      expect(top.map((h) => h.ch)).toEqual(N.questionAnswers[q as keyof typeof N.questionAnswers].top.map(([ch]) => ch))
      expect(rank(q)).toBe(N.questionAnswers[q as keyof typeof N.questionAnswers].rank)
    }
  })

  it("春 and 秋 share 6 of their 10 commonest neighbours in the lines", () => {
    const a = (N.contexts["春"] as readonly (readonly [string, number])[]).map(([c]) => c)
    const b = (N.contexts["秋"] as readonly (readonly [string, number])[]).map(([c]) => c)
    expect(a.filter((c) => b.includes(c))).toHaveLength(6)
  })
})

describe("the film's grid", () => {
  it("16 characters in four groups, at five points in training", () => {
    expect(GRID_CHARS).toHaveLength(16)
    expect(SNAPSHOT_EPOCHS).toEqual([0, 1, 2, 5, 10])
  })

  it("untrained: no blocks; after one epoch the groups are blocks; later the different-group cells fade (0.40 → 0.18) while the same-group ones stay high", () => {
    const m = SNAPSHOT_EPOCHS.map((_, s) => blockMeans(s))
    expect(Math.abs(m[0].within)).toBeLessThan(0.05)
    expect(Math.abs(m[0].across)).toBeLessThan(0.05)
    for (let s = 1; s < m.length; s++) expect(m[s].within).toBeGreaterThan(m[s].across + 0.3)
    expect(m[1].within).toBeGreaterThan(0.7)
    expect(m[4].across).toBeLessThan(m[1].across - 0.2)
    expect(m[4].within).toBeGreaterThan(0.5)
  })

  it("春 and 秋 at the first and last snapshot are the page's −0.06 and 0.62", () => {
    expect(f2(gridCos(0)[gridIndex("春")][gridIndex("秋")])).toBe("−0.06")
    expect(f2(gridCos(4)[gridIndex("春")][gridIndex("秋")])).toBe("0.62")
  })

  it("the last snapshot is the page's table", () => {
    for (const a of GRID_CHARS) for (const b of GRID_CHARS) expect(Math.abs(gridCos(4)[gridIndex(a)][gridIndex(b)] - cosOf(T, id(a), id(b)))).toBeLessThan(1e-6)
  })
})

describe("the map and the arithmetic", () => {
  it("the map has the commonest 400 characters, every position finite", () => {
    const m = pcaMap(T, MAP_SHOWN)
    expect(m.points).toHaveLength(400)
    for (const p of m.points) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
    const [x, y] = m.at(id("愁"))
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
  })

  it("乙 − 甲 + 丙 is computed on the stored unit vectors, and the three inputs can be kept or left out", () => {
    const [a, b, c] = Array.from("东西南").map(id)
    const x = offsetVec(T, a, b, c)
    expect(x).toHaveLength(64)
    expect(analogy(T, a, b, c, false, 1)[0].i).not.toBe(undefined)
    expect(analogy(T, a, b, c, true, 3).every((h) => ![a, b, c].includes(h.i))).toBe(true)
    expect(row(T, a)).toHaveLength(64)
  })
})

describe("the experiments render and survive their controls", () => {
  it("相近的字: before and after, every character on the buttons, the slider to both ends, an unknown character", () => {
    const { container } = render(<NearLabView loaded={loaded} />)
    expect(container.textContent).toContain(NEAR_TITLE)
    expect(container.textContent).toContain("秋")
    const text = () => container.textContent ?? ""
    for (const when of ["训练前", "训练后"]) {
      fireEvent.click(screen.getByRole("radio", { name: when }))
      for (const p of PICKS) {
        fireEvent.click(screen.getByRole("button", { name: p }))
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
      const k = screen.getByRole("slider") as HTMLInputElement
      for (const v of [k.min, k.max]) {
        fireEvent.change(k, { target: { value: v } })
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        expect(container.querySelectorAll("ol li")).toHaveLength(Number(v))
      }
    }
    fireEvent.click(screen.getByRole("radio", { name: "训练后" }))
    fireEvent.change(screen.getByLabelText("输入一个字"), { target: { value: "龘" } })
    expect(text()).toContain("不在字表里")
    fireEvent.change(screen.getByLabelText("输入一个字"), { target: { value: "愁" } })
    expect(text()).not.toContain("不在字表里")
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("相近的字: the notes say what the numbers say", () => {
    const after = nearNote("东", "after", neighbours(T, id("东"), 8))
    expect(after.text).toContain("西南北")
    expect(after.text).toContain("0.79")
    const before = nearNote("东", "before", neighbours(U0, id("东"), 8))
    expect(before.tone).toBe("warn")
    expect(before.text).toContain("随机数")
  })

  it("字的加减: every picked question, both methods, both candidate sets, a typed question", () => {
    const { container } = render(<PlusLabView loaded={loaded} />)
    expect(container.textContent).toContain(PLUS_TITLE)
    expect(container.textContent).toContain("全部")
    expect(container.textContent).toContain("304")
    expect(container.textContent).toContain("20")
    for (const method of ["乙 − 甲 + 丙", "只看丙，不加不减"]) {
      fireEvent.click(screen.getByRole("radio", { name: method }))
      for (const q of PICKED) {
        const a = Array.from(q)
        fireEvent.click(screen.getByRole("button", { name: `${a[0]}：${a[1]}＝${a[2]}：${a[3]}` }))
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
        expect(container.querySelectorAll("ol li")).toHaveLength(6)
      }
      fireEvent.click(screen.getByRole("switch"))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      fireEvent.click(screen.getByRole("switch"))
    }
    fireEvent.click(screen.getByRole("button", { name: "自己出题" }))
    expect(container.textContent).toContain("在下面填满三个字")
    const fill = (label: string, v: string) => fireEvent.change(screen.getByLabelText(`${label}：一个字`), { target: { value: v } })
    fill("甲", "春")
    fill("乙", "龘")
    fill("丙", "秋")
    expect(container.textContent).toContain("不在字表里")
    fill("乙", "夏")
    expect(container.querySelectorAll("ol li")).toHaveLength(6)
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("字的加减: the notes say what the numbers say", () => {
    const [a, b, c, d] = Array.from("东西南北").map(id)
    const plus = answer(T, a, b, c, d, "plus", true)
    expect(plus.rank).toBe(31)
    const n = plusNote(["东", "西", "南", "北"], "plus", true, plus)
    expect(n.tone).toBe("warn")
    expect(n.text).toContain("排第 31")
    const [a2, b2, c2, d2] = Array.from("来去出入").map(id)
    const ok = answer(T, a2, b2, c2, d2, "plus", true)
    expect(plusNote(["来", "去", "出", "入"], "plus", true, ok).tone).toBe("good")
    // keeping the three characters in, the first answer is one of them
    const keep = answer(T, a, b, c, d, "plus", false)
    expect(["东", "西", "南"]).toContain(keep.hits[0].ch)
    expect(plusNote(["东", "西", "南", "北"], "plus", false, keep).text).toContain("问题里自己的字")
    // 只看丙, three characters in: 丙 itself first, cosine 1
    const only = answer(T, a, b, c, d, "near", false)
    expect(only.hits[0].ch).toBe("南")
    expect(only.hits[0].cos).toBeCloseTo(1, 2)
    expect(pythonRound(1)).toBe("1.00")
  })
})
