/** The numbers of interpretability/probing, recomputed from the shipped model. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import { PROPS, charLabels, dataset, OPTIONS, ROUNDS, drawn, makeBank, runProbe } from "./probing-core"
import { LENS_TEXTS, lensTop } from "./probing-lens"
import { probingNumbers } from "./probing-numbers"
import data from "./probing-numbers.json"

const ROOT = path.resolve(__dirname, "../../..")
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)
const bank = makeBank(play)
const pc = (x: number) => Math.round(x * 100)

describe("interpretability/probing", () => {
  it("probe table: the numbers the text and the film quote", () => {
    const row = (id: (typeof ROUNDS)[number]) => ([0, 1, 2] as const).map((l) => runProbe(bank, id, l))
    expect(row("inLine").map((r) => pc(r.real))).toEqual([99, 99, 98])
    expect(row("prevScenery").map((r) => pc(r.real))).toEqual([63, 67, 68])
    expect(row("scenery").map((r) => pc(r.byChar))).toEqual([68, 71, 70])
    for (const id of ROUNDS) for (const r of row(id)) for (const v of [r.real, r.shuffled, r.byChar]) expect(v >= 0 && v <= 1).toBe(true)
  })

  it("balances the real labels before assigning random labels by character", () => {
    const train = dataset(bank.train, PROPS.scenery, 1)
    const test = dataset(bank.test, PROPS.scenery, 1)
    const label = charLabels(2)
    for (const p of train.points) label(p.ch)
    expect(test.y).toHaveLength(354)
    expect(data.scenery.testN).toBe(test.y.length)
    expect(dataset(bank.test, PROPS.prevScenery, 1).y).toHaveLength(260)
    expect(test.y.filter(Boolean)).toHaveLength(177)
    expect(test.points.filter((p) => label(p.ch))).toHaveLength(206)
    const row = runProbe(bank, "scenery", 1)
    expect(row.real - row.byChar).toBeCloseTo(0.2401, 4)
  })

  it("the picture draws finite points and every question is an option", () => {
    const pts = drawn(bank)
    expect(pts.length).toBe(240)
    expect(pts.every((p) => p.xy.every(Number.isFinite))).toBe(true)
    expect([...ROUNDS].sort()).toEqual([...OPTIONS].sort())
  })

  it("logit lens", () => {
    const top = (t: string, l: 0 | 1 | 2) => `${lensTop(play, t, l)[0].ch} ${(lensTop(play, t, l)[0].p * 100).toFixed(1)}`
    expect([0, 1, 2].map((l) => top(LENS_TEXTS[0], l as 0))).toEqual(["风 47.9", "风 3.2", "吹 6.2"])
    expect([0, 1, 2].map((l) => top(LENS_TEXTS[1], l as 0))).toEqual(["月 43.4", "月 10.2", "月 13.3"])
    expect(top(LENS_TEXTS[2], 0).startsWith("黄")).toBe(true)
  })
})

describe("interpretability/probing film data", () => {
  it("probing-numbers.json is what the functions give", () => {
    expect(probingNumbers(play)).toEqual(data)
  })
})
