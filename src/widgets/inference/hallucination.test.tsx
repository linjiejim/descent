/** The recording of inference/hallucination: the page's copy is the raw answers, and the tallies the text quotes. */
import fs from "node:fs"
import path from "node:path"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { BOOKS, DEAL, answersOf, declines, fakeAnswers, invented, realAnswered, shownSample, tally } from "./hallucination-core"
import { HallucinationBlindLab } from "./HallucinationBlindLab"

const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../public/data/inference/hallucination.raw.json"), "utf8"))
afterEach(cleanup)

describe("inference/hallucination", () => {
  it("shows the recorded answers word for word, five per book per way of asking", () => {
    expect(raw.records.length).toBe(60)
    for (const r of raw.records) expect(answersOf(r.variant, r.book)[r.sample]).toBe(r.response.choices[0].message.content)
  })

  it("the tallies the lesson quotes", () => {
    expect([fakeAnswers, invented("plain"), invented("honest"), realAnswered("honest")]).toEqual([15, 11, 0, 15])
    expect(tally("plain", "citrus").authors.length).toBe(5)
    expect(tally("plain", "mushroom").authors[0]).toEqual(["潘之恒", 3])
    expect(tally("plain", "waternut")).toEqual({ declined: 4, authors: [["沈璟", 1]] })
    for (const [id, who] of [["crab", "傅肱"], ["sugar", "王灼"], ["fungus", "陈仁玉"]]) for (const v of ["plain", "honest"] as const) expect(tally(v, id).authors).toEqual([[who, 5]])
  })

  it("the blind round shows one sure answer per book and three real, three made up", () => {
    for (const id of DEAL) expect(declines(answersOf("plain", id)[shownSample(id)])).toBe(false)
    expect(BOOKS.filter((b) => b.real).length).toBe(3)
    expect(new Set(DEAL).size).toBe(BOOKS.length)
  })

  it("keeps the answer off the page until the reader hands in", () => {
    const { container } = render(<HallucinationBlindLab />)
    expect(container.textContent).not.toContain("本课编的书名，没查到可靠著录")
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(container.textContent).toContain("本课编的书名，没查到可靠著录")
  })
})
