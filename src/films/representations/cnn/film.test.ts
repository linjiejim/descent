/**
 * The numbers the 卷积 film shows and says, against the lesson's functions (src/widgets/representations): the film
 * draws every picture and number from the same data and arithmetic, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { COUNTS, PIXELS, POOLED, SIZE } from "@/widgets/representations/cnn"
import { cnnValue } from "@/widgets/representations/CnnNumbers"
import { FILM_NUMBERS } from "./Film"
import script from "./film.json"
import timing from "./timing.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("卷积 film: the numbers on screen are the lesson's", () => {
  it("784 cells, 614,656 weights for a layer where every output sees every pixel, 9 for a shared kernel", () => {
    expect(FILM_NUMBERS.pixels).toBe(784)
    expect(PIXELS).toBe(SIZE * SIZE)
    expect(line("hook").caption).toContain("28 × 28")
    expect(line("hook").caption).toContain("784")
    expect(FILM_NUMBERS.dense).toBe(784 * 784)
    expect(FILM_NUMBERS.dense.toLocaleString("en-US")).toBe(cnnValue("dense"))
    expect(line("big").caption).toContain("614,656")
    // 「六十一万多个」
    expect(Math.floor(COUNTS.dense / 10000)).toBe(61)
    expect(line("nine").caption).toContain("61 万多个")
    expect(FILM_NUMBERS.shared).toBe(9)
    expect(line("nine").caption).toContain("9 个")
  })

  it("the pooled map is 14 × 14, as the narration says", () => {
    expect(POOLED).toBe(14)
    expect(FILM_NUMBERS.pooledSide).toBe(14)
    expect(line("half").caption).toContain("14 × 14")
    expect(line("pool").caption).toContain("2 × 2")
  })

  it("moved back, the feature map is the old one: the gap on screen is 0.000", () => {
    expect(FILM_NUMBERS.mapGap).toBeLessThan(1e-12)
    expect(cnnValue("mapGap")).toBe("0.000")
    // the strongest number keeps its size
    expect(FILM_NUMBERS.bestAfter.value).toBeCloseTo(FILM_NUMBERS.best.value, 12)
    // and moves exactly as far as the picture
    expect(FILM_NUMBERS.bestAfter.c - FILM_NUMBERS.best.c).toBe(FILM_NUMBERS.shift)
    expect(FILM_NUMBERS.bestAfter.r).toBe(FILM_NUMBERS.best.r)
  })

  it("the same patch in two places gives the same nine numbers and the same sum", () => {
    expect(FILM_NUMBERS.patchSame).toBe(true)
    expect(FILM_NUMBERS.sumHere).toBeCloseTo(FILM_NUMBERS.sumThere, 12)
  })

  it("the block of four keeps its biggest, which is the pooled cell", () => {
    expect(FILM_NUMBERS.pooledAt).toBe(FILM_NUMBERS.blockMax)
  })

  it("the two windows of chapter 1 are well apart", () => {
    const [a, b] = FILM_NUMBERS.twoSpots
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(8)
  })

  it("the film runs 2.5 to 4.5 minutes in six chapters and every chapter starts at a line", () => {
    expect(timing.duration).toBeGreaterThan(150)
    expect(timing.duration).toBeLessThan(270)
    expect(script.chapters.length).toBe(6)
    for (const c of script.chapters) expect(script.lines.some((l) => l.id === c.at)).toBe(true)
  })

  it("the narration names the two experiments by their titles on the page", async () => {
    const { LAB_TITLE: lab1 } = await import("@/widgets/representations/KernelLab")
    const { LAB_TITLE: lab2 } = await import("@/widgets/representations/ShiftLab")
    expect(line("todo1").text).toContain(lab1)
    expect(line("todo3").text).toContain(lab2)
  })
})
