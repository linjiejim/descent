/**
 * The numbers the 小批量与随机性 film shows and says, against the lesson's model (src/widgets/fit/sgd.ts): the film
 * draws every path and number from the same data and engine, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { LANDSCAPE, STARTS, advance, startRun } from "@/widgets/fit/descent"
import { fLoss, fLr } from "@/widgets/fit/format"
import { BAR, MIN_LOSS, RECORD, batchOrder, combinations, judge, spread, train, trainFast } from "@/widgets/fit/sgd"
import { FILM_NUMBERS, FILM_SEED, film } from "./Film"
import script from "./film.json"

const A = STARTS.A
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("小批量与随机性 film: the numbers on screen are the model's", () => {
  it("twelve points; at A four of the twelve one-point arrows point uphill, and their mean is the full one", () => {
    expect(FILM_NUMBERS.n).toBe(12)
    expect(line("hook").text).toContain("十二个点")
    const one = FILM_NUMBERS.fan[1]
    expect(one.batches.length).toBe(12)
    expect(FILM_NUMBERS.uphill).toBe(4)
    expect(one.downhill).toBe(8)
    expect(line("uphill").text).toContain("有四根")
    expect(one.mean.gw).toBeCloseTo(one.full.gw, 4)
    expect(one.mean.gb).toBeCloseTo(one.full.gb, 4)
  })

  it("the more points in a batch, the tighter the arrows (散得越小), down to none at all twelve", () => {
    const f = FILM_NUMBERS.fan
    expect(f[3].rms).toBeLessThan(f[1].rms)
    expect(f[6].rms).toBeLessThan(f[3].rms)
    expect(f[12].rms).toBeLessThan(1e-4)
  })

  it("chapter 2 picks out the batch chapter 1 grabbed", () => {
    const comb = combinations(12, 3)
    expect(comb[FILM_NUMBERS.pick]).toEqual([...FILM_NUMBERS.batch3].sort((a, b) => a - b))
  })

  it("an epoch: the full batch takes one step, batch size one takes twelve", () => {
    expect(train({ batch: 12, lr: 0.1, decay: false, seed: FILM_SEED }, 1).points.length - 1).toBe(1)
    expect(train({ batch: 1, lr: 0.1, decay: false, seed: FILM_SEED }, 1).points.length - 1).toBe(12)
    expect(line("count").caption).toContain("批大小 1，一轮要走 12 步")
  })

  it("twelve times the rate is past the line, so the full batch cannot catch up that way", () => {
    expect(FILM_NUMBERS.times12).toBeCloseTo(1.2, 10)
    expect(FILM_NUMBERS.times12).toBeGreaterThan(LANDSCAPE.threshold)
    expect(line("cap").text).toContain("加大十二倍")
    // and the full batch at that rate does diverge
    expect(advance(startRun(A.w, A.b), FILM_NUMBERS.times12, 20).diverged).toBe(true)
  })

  it("the race at 0.1 over five epochs: full batch 5 steps and 1.87; batch size one 60 steps, every one of 100 orders under 0.45", () => {
    expect(FILM_NUMBERS.lr).toBe(0.1)
    expect(FILM_NUMBERS.raceEpochs).toBe(5)
    expect(FILM_NUMBERS.raceFullSteps).toBe(5)
    expect(FILM_NUMBERS.raceFullLoss).toBe("1.869")
    expect(line("race").caption).toContain("0.1")
    expect(line("race").caption).toContain("5 步")
    expect(line("race").caption).toContain("1.87")
    expect(FILM_NUMBERS.raceFullShown).toBe("1.87")
    expect(FILM_NUMBERS.raceOneSteps).toBe(60)
    expect(line("race2").caption).toContain("60 步")
    expect(FILM_NUMBERS.raceSeeds).toBe(100)
    expect(line("race2").caption).toContain("100 种")
    expect(FILM_NUMBERS.raceAll.length).toBe(100)
    for (const L of FILM_NUMBERS.raceAll) expect(L).toBeLessThan(0.45)
    expect(FILM_NUMBERS.raceUnder).toBe(0.45)
    expect(line("race2").caption).toContain("0.45 以下")
    // the hundred are seeds 1–100 of the same run the lab trains (double precision, checked against the engine)
    const engine = train({ batch: 1, lr: 0.1, decay: false, seed: 7 }, 5).points.at(-1)!.loss
    expect(Math.abs(engine - FILM_NUMBERS.raceAll[6]) / engine).toBeLessThan(1e-4)
    // and every one of them is ahead of the full batch
    expect(Math.max(...FILM_NUMBERS.raceAll)).toBeLessThan(Number(FILM_NUMBERS.raceFullLoss))
  })

  it("the fixed rate jumps about at the end; 0.03 is narrower; the decaying run settles narrower", () => {
    const j = FILM_NUMBERS.jitter
    const s = FILM_NUMBERS.slower
    const d = FILM_NUMBERS.decayed
    expect(j.max).toBeGreaterThan(BAR)
    expect(j.max - j.min).toBeGreaterThan(s.max - s.min)
    expect(d.max - d.min).toBeLessThan(j.max - j.min)
    // 0.03 is slower at the start (前面走得太慢): through the fifth epoch, its lowest loss is above 0.1's highest
    const fifth = (r: typeof FILM_NUMBERS.runs.slower) => r.points.slice(4 * 12 + 1, 5 * 12 + 1).map((p) => p.loss)
    expect(Math.min(...fifth(FILM_NUMBERS.runs.slower))).toBeGreaterThan(Math.max(...fifth(FILM_NUMBERS.runs.jitter)))
  })

  it("at the bottom the full gradient is zero and no one-point gradient is", () => {
    const f = FILM_NUMBERS.fanBottom[1]
    expect(Math.hypot(f.full.gw, f.full.gb)).toBeLessThan(1e-3)
    for (const g of f.batches) expect(Math.hypot(g.gw, g.gb)).toBeGreaterThan(0.01)
    expect(FILM_NUMBERS.fanBottom[6].rms).toBeLessThan(f.rms)
  })

  it("the film's runs are not the record the lesson asks the reader to rescue", () => {
    expect(FILM_SEED).not.toBe(RECORD.seed)
    expect(MIN_LOSS).toBeLessThan(BAR)
    expect(judge(train(RECORD)).pass).toBe(false)
    expect(fLoss(BAR)).toBe("0.0644")
    expect(trainFast(RECORD).losses.length).toBe(241)
  })

  it("the narration names the experiments as the page does", () => {
    expect(line("lab1").text).toContain("一小批算出来的梯度")
    expect(line("lab2").text).toContain("救回一次训练")
    expect(line("lab2").text).toContain("要不要逐步减小")
    expect(line("save").text).toContain("存为我的模型")
  })

  it("the batch chapter 1 grabs is fixed by the seed (the first of the first epoch), not picked for how its step goes", () => {
    expect(FILM_NUMBERS.batch3).toEqual(batchOrder(3, FILM_SEED, 1)[0])
  })

  it("the decaying run settles but does not get under the bar: the film never plays a passing setting of experiment two", () => {
    const d = FILM_NUMBERS.runs.decayed.settings
    expect(d.decay).toBe(true)
    expect(d.lr).not.toBe(RECORD.lr)
    expect(judge(FILM_NUMBERS.runs.decayed).pass).toBe(false)
  })

  it("every line with spoken numerals has a caption in digits, one caption sentence per spoken sentence", () => {
    const sentences = (x: string) => x.match(/[^。！？]+[。！？]?/g)!.length
    for (const id of ["hook", "many", "full", "one", "uphill", "avg", "epoch", "count", "race", "race2", "cap", "notzero", "width"]) {
      const l = line(id)
      expect(l.caption, id).not.toBe(l.text)
      expect(l.caption, id).not.toMatch(/十二个|十二根|十二步|零点|一百万|四根|五轮|五步|十二倍|一点二/)
      expect(sentences(l.caption), id).toBe(sentences(l.text))
    }
  })

  it("the cap line names the fixed-rate limit, and the number is the lesson's", () => {
    expect(line("cap").caption).toContain(fLr(LANDSCAPE.threshold))
  })

  it("the poster is the fan at A with the uphill arrows red", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.four + 1.2)
    expect(film.poster).toBeLessThan(b.average)
  })

  it("the fan's spread at A is the lab's", () => {
    expect(FILM_NUMBERS.fan[1].rms).toBe(spread(A.w, A.b, 1).rms)
  })
})
