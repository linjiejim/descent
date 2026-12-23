/** The numbers and names the 位置 film shows and says, held to the lab's own functions. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as BLIND, PICK_LABEL } from "@/widgets/tokens/PositionBlindLab"
import { LAB_TITLE as ROPE_NAME } from "@/widgets/tokens/PositionRopeLab"
import { ROUNDS, shuffled } from "@/widgets/tokens/position-rounds"
import { AFTER, BEFORE, ROPE_DOT, ROPE_MOVED, TOY_AFTER, TOY_BEFORE } from "./film-data"
import script from "./film.json"

const text = script.lines.map((l) => ("caption" in l && l.caption ? l.caption : l.text)).join("")

describe("位置 film: what it says is what it shows", () => {
  it("names the experiments as the page does", () => {
    expect(text).toContain(BLIND)
    expect(text).toContain(ROPE_NAME)
    expect(PICK_LABEL).toEqual(["甲带位置向量", "乙带位置向量"])
  })

  it("chapter 1: trading seats moves the weights with the characters and leaves the last output alone", () => {
    expect(BEFORE[2]).toBe(AFTER[2])
    expect(TOY_AFTER.weights[0]).toBeCloseTo(TOY_BEFORE.weights[1], 12)
    expect(TOY_AFTER.weights[1]).toBeCloseTo(TOY_BEFORE.weights[0], 12)
    TOY_AFTER.out.forEach((x, i) => expect(x).toBeCloseTo(TOY_BEFORE.out[i], 12))
  })

  it("chapter 4: the RoPE dot is −0.12 at (1, 3) and again at (6, 8)", () => {
    expect(ROPE_DOT.toFixed(2)).toBe("-0.12")
    expect(ROPE_MOVED).toBeCloseTo(ROPE_DOT, 12)
    expect(text).toContain("第 1 位和第 3 位，点积是 −0.12")
    expect(text).toContain("第 6 位和第 8 位，还是 −0.12")
  })

  it("gives away neither the one-layer / two-layer prediction nor a round of the blind test", () => {
    expect(text).not.toMatch(/单层时|两层的会变|只有两层/)
    for (const r of ROUNDS) expect(text).not.toContain(shuffled(r.text, r.seed))
  })
})
