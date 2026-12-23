import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { GPTTrainer, CharTokenizer } from "@/engine"
import { buildCouplets } from "../../../scripts/data/pretraining/train-gpt-corpus.ts"
import { COUPLET, GOAL_OK, GOAL_VAL, MODEL, OPENINGS, SEED, TRAIN, CHECKPOINTS, REPORT_EVERY, corpusStats, measure, passes, probe, writeCouplets } from "./train-gpt-core.ts"
import { makeRound, score } from "./train-gpt-blind.ts"
import { packModel, unpackModel } from "./train-gpt-pack.ts"
import { numbersFrom } from "./train-gpt-numbers.ts"
import numbers from "./train-gpt-numbers.json"
import { TG } from "./TrainGptNum.tsx"

const DIR = path.resolve(__dirname, "../../../public/data/pretraining/train-gpt")
const read = (f: string) => fs.readFileSync(path.join(DIR, f), "utf8")
const text = read("couplets.txt")
const run = JSON.parse(read("run.json"))
const long = JSON.parse(read("long.json"))
const seeds = JSON.parse(read("seeds.json"))
const stats = corpusStats(text)
const trainer = () => new GPTTrainer({ text, seed: SEED, model: MODEL, train: TRAIN })

describe("pretraining/train-gpt", () => {
  it("the corpus file is what the script builds from 《全唐诗》, and every line is a couplet without repeats", () => {
    expect(buildCouplets().join("\n") + "\n").toBe(text)
    expect(stats.lines.every((l) => COUPLET.test(l))).toBe(true)
    expect(new Set(stats.lines).size).toBe(stats.lines.length)
  })

  it("holds out the same lines the trainer does", () => {
    const t = trainer()
    const held = t.tokenizer.decode(t.valData)
    expect(held).toContain(stats.heldLines.join("\n"))
    expect(stats.trainLines.filter((l) => stats.heldLines.includes(l))).toEqual([])
  })

  it("every opening is written with characters the model knows, and every checkpoint is reported", () => {
    const tok = CharTokenizer.fromText(text)
    for (const o of OPENINGS) for (const c of o) expect(tok.has(c), c).toBe(true)
    expect(CHECKPOINTS.every((s) => s % REPORT_EVERY === 0)).toBe(true)
  })

  it("training the first 200 steps here gives the recorded run again", () => {
    const t = trainer()
    for (let i = 0; i < 200; i++) expect(Math.abs(t.trainStep() - run.losses[i])).toBeLessThan(2e-3)
    const p = probe(t.model, t.tokenizer, stats, 200, t.evaluate(16))
    const rec = run.probes.find((q: { step: number }) => q.step === 200)
    expect(p.ok).toBeCloseTo(rec.ok, 3)
    expect(p.comma).toBeCloseTo(rec.comma, 3)
    expect(p.writes).toEqual(rec.writes)
  }, 120_000)

  it("the numbers file is up to date with the records", () => {
    expect(numbersFrom(text, run, long, seeds)).toEqual(numbers)
  })

  it("the order the text quotes holds in the record: common characters, then marks and shape, pairs last", () => {
    const at = (step: number) => numbers.stops.find((s) => s.step === step)!
    expect(at(25).common).toBeGreaterThanOrEqual(numbers.realCommon)
    expect((at(25).comma + at(25).stop) / 2).toBeLessThan(0.2)
    expect(at(25).pair).toBeLessThan(numbers.realPair / 2)
    expect(at(300).ok).toBeGreaterThanOrEqual(GOAL_OK)
    expect(at(400).pair).toBeLessThan(numbers.realPair / 2)
    expect(at(1600).pair).toBeGreaterThan(numbers.realPair * 0.9)
    expect(at(1200).ok).toBeLessThan(at(800).ok)
  })

  it("and on six seeds: common characters are there at 25 steps while the marks are not", () => {
    const at = (step: number) => seeds.filter((s: { step: number }) => s.step === step)
    expect(at(25)).toHaveLength(6)
    for (const s of at(25)) {
      expect(s.common).toBeGreaterThan(0.33)
      expect((s.comma + s.stop) / 2).toBeLessThan(0.2)
    }
  })

  it("the challenge is met with room to spare on all six seeds by 800 steps", () => {
    for (const s of seeds.filter((r: { step: number }) => r.step === 800)) {
      expect(s.ok).toBeGreaterThanOrEqual(GOAL_OK + 0.08)
      expect(s.valLoss).toBeLessThanOrEqual(GOAL_VAL - 0.1)
      expect(passes(s)).toBe(true)
    }
  })

  it("training longer raises the held-out loss and does not copy whole couplets", () => {
    expect(long.valLoss).toBeGreaterThan(Math.min(...run.probes.map((p: { valLoss: number }) => p.valLoss)) + 0.3)
    expect(long.trainLoss).toBeLessThan(3)
    expect(long.copies.whole).toBe(0)
    expect(TG.longWhole).toBe("0")
  })

  it("an untrained model starts at about ln(vocabulary) and writes nothing 合格", () => {
    const t = trainer()
    expect(Math.abs(t.evaluate(8) - Math.log(t.tokenizer.vocabSize))).toBeLessThan(0.05)
    expect(measure(stats, writeCouplets(t.model, t.tokenizer, 20, 1)).ok).toBe(0)
  })

  it("the saved model is small and behaves like the one it came from", () => {
    const t = trainer()
    while (t.step < 400) t.trainStep()
    const tok = t.tokenizer
    const packed = packModel(t.model, tok.chars)
    expect(JSON.stringify(packed).length).toBeLessThan(60_000)
    const back = unpackModel(packed)
    const ids = tok.encode("\n春山")
    const a = t.model.nextTokenProbs(ids)
    const b = back.nextTokenProbs(ids)
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(0.02)
    const before = measure(stats, writeCouplets(t.model, tok, 50, 3))
    const after = measure(stats, writeCouplets(back, tok, 50, 3))
    expect(Math.abs(before.ok - after.ok)).toBeLessThan(0.15)
  }, 120_000)

  it("a blind round has two couplets from each source, the same for the same seed, scored as judged", () => {
    const mine = run.probes.find((p: { step: number }) => p.step === 800).couplets
    const items = makeRound(1, mine, long.couplets, stats.heldLines)
    expect(items).toEqual(makeRound(1, mine, long.couplets, stats.heldLines))
    expect(items).not.toEqual(makeRound(2, mine, long.couplets, stats.heldLines))
    for (const w of ["mine", "long", "real"]) expect(items.filter((i) => i.where === w)).toHaveLength(2)
    expect(items.every((i) => COUPLET.test(i.text))).toBe(true)
    expect(score(items, items.map((i) => i.where)).right).toBe(6)
    expect(score(items, items.map(() => "real" as const))).toEqual({ right: 2, total: 6, realDoubted: 0, fooled: 4 })
  })
})
