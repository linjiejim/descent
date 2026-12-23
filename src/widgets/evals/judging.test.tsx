/** The recorded judge's numbers evals/judging quotes, and the two experiments. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { JudgeBlindLab, PICK, SKIP_LABEL } from "./JudgeBlindLab"
import { JudgeRecordLab, recordNote } from "./JudgeRecordLab"
import { CALLS, QUESTIONS, coinFirstTwice, judgeReplies, judgeTally, outcome, readerTally, rounds, type Slot } from "./judging"

afterEach(cleanup)

describe("the recorded judge", () => {
  it("54 calls, six questions, all replies well formed", () => {
    expect(CALLS).toBe(54)
    expect(QUESTIONS).toHaveLength(6)
    expect(judgeReplies()).toEqual({ total: 36, one: 27, two: 9, tie: 0 })
  })
  it("the tallies", () => {
    expect(judgeTally("ab")).toEqual({ same: 3, first: 3, second: 0, mixed: 0 })
    expect(judgeTally("al")).toEqual({ same: 4, first: 2, second: 0, mixed: 0 })
    expect(judgeTally("bl")).toEqual({ same: 0, first: 6, second: 0, mixed: 0 })
    expect(recordNote("bl")).toContain("6 道两次都选排在前面的")
  })
  it("outcomes of two swapped replies", () => {
    expect([outcome("1", "2"), outcome("2", "1"), outcome("1", "1"), outcome("2", "2"), outcome("0", "0"), outcome("0", "1")]).toEqual(["same", "same", "first", "second", "same", "mixed"])
  })
})

describe("the reader's rounds", () => {
  it("each pair comes twice, swapped, never back to back", () => {
    for (let g = 0; g < 20; g++) {
      const r = rounds(g)
      expect(r).toHaveLength(12)
      for (let q = 0; q < 6; q++) {
        const two = r.filter((x) => x.q === q)
        expect(new Set(two.map((x) => x.first)).size).toBe(2)
      }
      expect(r[5].q).not.toBe(r[6].q)
    }
  })
  it("a reader who always takes the first gets six first-first", () => {
    const picks = Array<Slot>(12).fill(1)
    expect(readerTally(rounds(0), picks)).toMatchObject({ first: 6, same: 0 })
    expect(coinFirstTwice(0)).toBeCloseTo(1, 12)
  })
  it("plays to the end, and can skip", () => {
    const { container } = render(createElement(JudgeBlindLab))
    for (let i = 0; i < 12; i++) fireEvent.click(screen.getByText(PICK[1]))
    expect(container.textContent).toContain("6 / 6")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
    const again = render(createElement(JudgeBlindLab))
    fireEvent.click(screen.getByText(SKIP_LABEL))
    expect(again.container.textContent).toContain("顺序对调")
    cleanup()
    render(createElement(JudgeRecordLab))
  })
})
