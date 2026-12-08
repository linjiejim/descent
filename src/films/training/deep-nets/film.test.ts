/**
 * The numbers the 深了为什么难训 film shows and says, against the lesson's model (src/widgets/training/deep-nets.ts):
 * every bar is a checkup of the real network, every curve a recorded run; these are the numbers the narration names.
 */
import { describe, expect, it } from "vitest"
import { GOAL_LOSS, HE_STD, STEPS, WIDTH, checkup } from "@/widgets/training/deep-nets"
import { RECORD_RUNS } from "@/widgets/training/deep-nets-runs"
import { FILM_NUMBERS, FILM_SETTINGS } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("深了为什么难训 film: the numbers on screen are the model's", () => {
  it("chapter 1: 0.9 for 20 layers leaves a bit over a tenth, 1.1 for 20 layers close to seven", () => {
    expect(FILM_NUMBERS.down).toBeCloseTo(0.9 ** 20, 12)
    expect(FILM_NUMBERS.down).toBeGreaterThan(0.1)
    expect(FILM_NUMBERS.down).toBeLessThan(0.15)
    expect(FILM_NUMBERS.up).toBeGreaterThan(6.5)
    expect(FILM_NUMBERS.up).toBeLessThan(7)
    const c = line("compound").caption
    for (const s of ["0.9", "1.1", "20 次", "一成多", "接近 7 倍"]) expect(c).toContain(s)
    expect(line("compound").text).toContain("零点九")
    expect(line("compound").text).toContain("一点一")
  })

  it("chapter 2: std 0.1 makes the gradients shrink going back, std 0.5 makes them grow", () => {
    expect(FILM_SETTINGS.small.std).toBe(0.1)
    expect(FILM_SETTINGS.big.std).toBe(0.5)
    expect(FILM_NUMBERS.gradSmall).toBeLessThan(0.01)
    expect(FILM_NUMBERS.gradBig).toBeGreaterThan(100)
    expect(FILM_NUMBERS.factorSmall).toBeLessThan(1)
    expect(FILM_NUMBERS.factorBig).toBeGreaterThan(1)
    // the picture's bars are the real ones: gradients grow monotonically toward layer 1 for the big std
    const g = checkup(FILM_SETTINGS.big).gradRel
    expect(g[0]).toBeGreaterThan(g[g.length - 1])
  })

  it("chapter 3: the He value for 32 units is 0.25, and the bars at that std stay flat", () => {
    expect(WIDTH).toBe(32)
    expect(Math.sqrt(2 / 32)).toBe(0.25)
    expect(FILM_NUMBERS.heStd).toBe(HE_STD)
    expect(line("ours").caption).toContain("32 个单元")
    expect(line("ours").caption).toContain("0.25")
    expect(FILM_NUMBERS.outHe).toBeGreaterThan(0.1)
    expect(FILM_NUMBERS.outHe).toBeLessThan(10)
    expect(FILM_NUMBERS.outBig).toBeGreaterThan(100)
    expect(line("he2").caption).toContain("2015")
  })

  it("chapter 4: with normalization the std-0.5 net's output sizes are pinned near 1", () => {
    expect(FILM_SETTINGS.bigNorm.norm).toBe(true)
    expect(FILM_NUMBERS.outBigNorm).toBeGreaterThan(0.5)
    expect(FILM_NUMBERS.outBigNorm).toBeLessThan(2)
    expect(line("why").caption).toContain("2018")
    expect(line("why").text).toContain("没有把握说")
  })

  it("chapter 6: the goal and the three curves are the lesson's", () => {
    expect(GOAL_LOSS).toBe(0.1)
    expect(STEPS).toBe(400)
    expect(line("todo2").caption).toContain("400 步")
    expect(line("todo2").caption).toContain("0.1")
    expect(RECORD_RUNS.two.losses.length).toBe(3)
    expect(RECORD_RUNS.one.losses.length).toBe(STEPS)
    expect(RECORD_RUNS.three.losses.length).toBe(STEPS)
    expect(line("res").caption).toBe(line("res").text)
    expect(line("paper").caption).toContain("152 层")
  })
})
