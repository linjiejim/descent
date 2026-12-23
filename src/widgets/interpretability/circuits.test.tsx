/** The numbers of interpretability/circuits, recomputed from the shipped tiny model. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { STRINGS, workers } from "./CircuitsLab"
import { HEADS, answerProb, copyScore, makeTiny, patchPrompts, patched, run, testStrings } from "./circuits-core"
import data from "./circuits-film.json"
import { circuitsFilm } from "./circuits-film"

const bin = fs.readFileSync(path.resolve(__dirname, "../../../public/data/interpretability/circuits/induction.bin"))
const tiny = makeTiny(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer)
const pc = (x: number) => Math.round(x * 1000) / 10

describe("interpretability/circuits", () => {
  const strings = testStrings(tiny, STRINGS)
  const full = copyScore(tiny, strings)
  const without = HEADS.map((h) => copyScore(tiny, strings, new Set([h])))

  it("four heads break copying when left out alone", () => {
    expect(full).toBeGreaterThan(0.85)
    expect(pc(full)).toBe(92.7)
    expect(strings.reduce((n, s) => n + s.copy.length, 0)).toBe(215)
    expect(workers(full, without)).toEqual([0, 1, 2, 5])
    console.log("full", pc(full), without.map(pc).join(" "))
  })

  it("patching: 2.2 brings the answer back, 1.3 partly, the rest hardly at all", () => {
    const p = patchPrompts(tiny)
    expect(pc(answerProb(run(tiny, p.clean), p.answer))).toBeGreaterThan(99)
    expect(pc(answerProb(run(tiny, p.broken), p.answer))).toBeLessThan(1)
    const broken = answerProb(run(tiny, p.broken), p.answer)
    expect(pc(broken)).toBe(0.5)
    expect(pc(patched(tiny, 0))).toBe(0.4)
    expect(patched(tiny, 0)).toBeLessThan(broken)
    expect(pc(patched(tiny, 2))).toBe(21.8)
    expect(pc(patched(tiny, 0, 2))).toBe(98.5)
    expect(patched(tiny, 0, 2) - patched(tiny, 2)).toBeGreaterThan(0.76)
    const got = HEADS.map((h) => pc(patched(tiny, h)))
    expect(got[5]).toBeGreaterThan(98)
    expect(got[2]).toBeGreaterThan(15)
    expect(got[2]).toBeLessThan(30)
    for (const h of [0, 1, 3, 4, 6, 7]) expect(got[h]).toBeLessThan(1)
  })

  it("circuits-film.json is what the functions give; turning every head off stays finite", () => {
    expect(circuitsFilm(tiny)).toEqual(data)
    expect(Number.isFinite(copyScore(tiny, strings, new Set(HEADS)))).toBe(true)
  })
})
