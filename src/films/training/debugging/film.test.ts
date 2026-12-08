/**
 * The numbers the 训练诊断 film shows and says, against the lesson's runs (src/widgets/training/debugging.ts, which
 * debugging.test.tsx retrains and checks against the snapshot the film reads).
 */
import { describe, expect, it } from "vitest"
import { CHANCE, DATA, DATA_RECIPE, EVAL_EVERY, FILM_SETUPS } from "@/widgets/training/debugging"
import { dbgValue, runs } from "@/widgets/training/DebugNum"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("训练诊断 film: the numbers on screen are the runs'", () => {
  it("the start is ln 2 = 0.693, and the healthy run starts at 0.698", () => {
    expect(CHANCE).toBeCloseTo(Math.log(2), 12)
    expect(line("start").caption).toContain("0.69")
    expect(line("start").caption).toContain("ln 2")
    expect(line("init").caption).toContain("0.698")
    expect(FILM_NUMBERS.healthy.trainStart.toFixed(3)).toBe("0.698")
  })
  it("two hundred validation points, one every ten steps, two classes in halves", () => {
    expect(DATA_RECIPE.val).toBe(200)
    expect(FILM_NUMBERS.valPoints).toBe(200)
    expect(EVAL_EVERY).toBe(10)
    expect(line("val").text).toContain("两百个")
    expect(line("val").text).toContain("每隔十步")
    expect(FILM_NUMBERS.perClass).toBe(200)
    expect(DATA.train.labels.filter((l) => l === 1).length).toBe(200)
  })
  it("0.0003 is still falling at step 600; 0.1 jumps at step 1 and stops far above the normal run", () => {
    expect(FILM_SETUPS.slow.lr).toBe(0.0003)
    expect(FILM_SETUPS.slow.steps).toBe(600)
    expect(line("slow").caption).toContain("0.0003")
    expect(line("slow").caption).toContain("600 步")
    const slow = FILM_NUMBERS.slow
    expect(slow.trainEnd).toBeLessThan(slow.trainStart)
    expect(FILM_SETUPS.big.lr).toBe(0.1)
    expect(line("big").caption).toContain("0.1")
    const big = FILM_NUMBERS.big
    expect(big.trainMaxStep).toBe(1)
    expect(FILM_NUMBERS.bigStep1).toBeGreaterThan(big.trainStart)
    expect(big.trainEnd).toBeGreaterThan(5 * FILM_NUMBERS.healthy.trainEnd)
  })
  it("9 and 11 neurons of 16 stay at zero in the stuck run, 3 and 1 in the normal one", () => {
    expect(line("inside").caption).toContain("16 个神经元里，有 9 个")
    expect(line("inside").caption).toContain("第二层有 11 个")
    expect(line("inside").caption).toContain("3 个和 1 个")
    expect(FILM_NUMBERS.big.dead).toEqual([9, 11])
    expect(FILM_NUMBERS.healthy.dead).toEqual([3, 1])
    expect(runs.big.deadIdx.map((d: number[]) => d.length)).toEqual([9, 11])
    expect(dbgValue("bigDead1")).toBe("9")
  })
  it("2 neurons a layer: both lines flat and close; the long run has its lowest validation loss at 170", () => {
    expect(FILM_SETUPS.small.width).toBe(2)
    const sm = FILM_NUMBERS.small
    expect(Math.abs(sm.trainEnd - sm.valEnd)).toBeLessThan(0.05)
    expect(sm.trainEnd).toBeGreaterThan(0.5)
    const lg = FILM_NUMBERS.long
    expect(lg.valMinStep).toBe(170)
    expect(lg.valMin.toFixed(3)).toBe("0.070")
    expect(lg.valEnd.toFixed(3)).toBe("0.158")
    expect(line("minstep").caption).toContain("第 170 步")
    expect(line("minstep").caption).toContain("0.070")
    expect(line("minstep").caption).toContain("0.158")
    expect(lg.trainEnd).toBeLessThan(0.02 + 1e-9)
    expect(FILM_NUMBERS.longSteps).toBe(1000)
  })
  it("the shuffled-labels run: training falls, validation never gets under ln 2", () => {
    const bug = FILM_NUMBERS.bug
    expect(bug.trainEnd).toBeLessThan(bug.trainStart - 0.05)
    expect(bug.valMin).toBeGreaterThanOrEqual(CHANCE - 0.01)
  })
  it("the closing names the lesson's goal: validation loss under 0.1", () => {
    expect(line("rescue").caption).toContain("低于 0.1")
    expect(line("rescue").text).toContain("救一个网络")
  })
  it("the poster is after both curves are down", () => {
    expect(film.poster).toBeGreaterThan(film.timing.beats.good)
  })
})
