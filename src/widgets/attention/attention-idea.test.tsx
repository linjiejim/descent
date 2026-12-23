import fs from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { softmaxVec } from "@/engine"
import { CLASSES, GAIN, ITEMS, SENTENCE, answerOf, attendSentence, itemVector, makeRound, matches, solveRound } from "./attention-idea"
import { AttentionIdeaAllocLab, ONLY_ONE, verdict } from "./AttentionIdeaAllocLab"
import { ORIGINAL, START_ASKER, SwapView, compare, fmtShift, sentenceVectors, shuffled } from "./AttentionIdeaSwapLab"
import { trainedTable } from "../representations/charvec"

afterEach(cleanup)

const vectors = sentenceVectors(trainedTable(JSON.parse(fs.readFileSync("public/data/representations/char-vectors.json", "utf8"))))

describe("当一回注意力", () => {
  const rounds = Array.from({ length: 200 }, (_, i) => makeRound(i + 1))

  it("always makes a round that separates good from bad", () => {
    for (const r of rounds) {
      const s = solveRound(r)
      expect(r.items).toHaveLength(ITEMS)
      expect(matches(r).length).toBeGreaterThanOrEqual(2)
      expect(s.error).toBeLessThan(0.2)
      expect(s.onlyOne.error).toBeGreaterThanOrEqual(1)
      expect(s.even.error).toBeGreaterThanOrEqual(1.2)
      expect(s.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
    }
  })

  it("changes the question from round to round", () => {
    const keys = new Set(rounds.slice(0, 20).map((r) => JSON.stringify([r.ask, r.items])))
    expect(keys.size).toBe(20)
  })

  it("scores by the dot product: 4 for the asked class, 0 otherwise, the number plays no part", () => {
    const r = makeRound(1)
    const s = solveRound(r)
    r.items.forEach((it, j) => expect(s.scores[j]).toBe(it.cls === r.ask ? 4 : 0))
    expect(itemVector(r.items[0])).toHaveLength(CLASSES.length + 1)
    expect(s.answer).toBeCloseTo(answerOf(r, s.weights), 12)
  })

  it("first round: the numbers the lesson's text quotes", () => {
    const r = makeRound(1)
    const s = solveRound(r)
    expect(CLASSES[r.ask]).toBe("乙")
    expect(s.target).toBe(6.5)
    expect(s.answer.toFixed(2)).toBe("6.42")
    expect(s.onlyOne.error).toBe(1.5)
    const match = s.weights[matches(r)[0]]
    expect((match * 100).toFixed(1)).toBe("48.7")
  })

  it("adding the same number to every score leaves the weights alone (the prediction)", () => {
    const s = [4, 0, 0, 4, 0]
    softmaxVec(s).forEach((w, i) => expect(softmaxVec(s.map((x) => x + 10))[i]).toBeCloseTo(w, 12))
  })

  it("keeps the answer off the screen until the reader hands in or asks", () => {
    render(<AttentionIdeaAllocLab />)
    const r = makeRound(1)
    const s = solveRound(r)
    expect(document.body.textContent).not.toContain(s.target.toFixed(2))
    const submit = screen.getByRole("button", { name: "交卷" })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    for (const j of matches(r)) for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole("button", { name: `第 ${j + 1} 项 ${CLASSES[r.items[j].cls]}${r.items[j].num} 加 25%` }))
    expect((submit as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(submit)
    expect(document.body.textContent).toContain(verdict(r, r.items.map((_, j) => (matches(r).includes(j) ? 50 : 0))))
  })

  it("names the pick-one baseline one way, and says how to split between three", () => {
    render(<AttentionIdeaAllocLab />)
    fireEvent.click(screen.getByRole("button", { name: "换一题" }))
    fireEvent.click(screen.getByRole("button", { name: "换一题" }))
    expect(matches(makeRound(3))).toHaveLength(3)
    expect(document.body.textContent).toContain("可以试 30%、35%、35%")
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).toContain(`${ONLY_ONE} / 差`)
    expect(document.body.textContent).not.toContain("最好的一个")
  })

  it("can show the answer straight away, and the next round is a new one", () => {
    render(<AttentionIdeaAllocLab />)
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(document.body.textContent).toContain(verdict(makeRound(1), null))
    fireEvent.click(screen.getByRole("button", { name: "换一题" }))
    expect(document.body.textContent).toContain("第 2 题")
    expect(document.body.textContent).not.toContain("NaN")
  })
})

describe("换个位置", () => {
  it("without position vectors the weights follow the characters and the output does not move", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let asker = 0; asker < SENTENCE.length; asker++) {
        const c = compare(vectors, shuffled(seed), asker, false)
        expect(c.weightShift).toBeLessThan(1e-9)
        expect(c.outShift).toBeLessThan(1e-9)
      }
    }
  })

  it("with position vectors they move", () => {
    const c = compare(vectors, shuffled(1), START_ASKER, true)
    expect(c.weightShift).toBeGreaterThan(0.02)
    expect(c.outShift).toBeGreaterThan(0.1)
  })

  it("never prints a small change as 0.000", () => {
    const order = [...ORIGINAL]
    ;[order[0], order[1]] = [order[1], order[0]]
    const c = compare(vectors, order, START_ASKER, true)
    expect(fmtShift(c.weightShift)).toBe("小于 0.001")
    expect(fmtShift(c.outShift)).toBe("小于 0.001")
    expect(fmtShift(0)).toBe("0")
  })

  it("霜 keeps about 68% of its weight on itself in the original order", () => {
    const a = attendSentence(vectors, ORIGINAL, START_ASKER, false)
    expect(GAIN).toBe(4)
    expect(a.weights[START_ASKER].toFixed(2)).toBe("0.68")
  })

  it("lets two characters be swapped from the keyboard", () => {
    render(<SwapView vectors={vectors} />)
    fireEvent.click(screen.getByRole("button", { name: /^第 1 位/ }))
    fireEvent.click(screen.getByRole("button", { name: /^第 10 位/ }))
    expect(screen.getByRole("button", { name: /^第 1 位「霜」/ })).toBeTruthy()
    fireEvent.click(screen.getByRole("switch"))
    expect(document.body.textContent).not.toContain("NaN")
    fireEvent.click(screen.getByRole("button", { name: "回到原顺序" }))
    expect(screen.getByRole("button", { name: /^第 1 位「床」/ })).toBeTruthy()
  })
})
