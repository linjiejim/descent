/**
 * The numbers the 循环网络 film shows and says, against the lesson's model (src/widgets/representations/rnn.ts):
 * the film draws every state, curve and number from the same functions, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { CHARS, FAR, NEAR, PARAMS, analyze, fRemain, netAt, read, step } from "@/widgets/representations/rnn"
import { rnnValue } from "@/widgets/representations/RnnNumbers"
import { FILM_NUMBERS, READ_FIRST_20, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("循环网络 film: the numbers on screen are the model's", () => {
  it("the hidden state is 16 numbers and the weights are 256 + 128 = 384, as the narration says", () => {
    expect(FILM_NUMBERS.hidden).toBe(16)
    expect(FILM_NUMBERS.paramsW).toBe(256)
    expect(FILM_NUMBERS.paramsU).toBe(128)
    expect(FILM_NUMBERS.params).toBe(384)
    expect(PARAMS).toBe(384)
    expect(line("state").caption).toContain("16 个数")
    expect(line("fixed").caption).toContain("16 个")
    expect(line("same").caption).toContain("384 个")
    expect(line("same").caption).toContain("5 个字")
    expect(line("same").caption).toContain("40 个字")
    expect(rnnValue("params")).toBe("384")
  })

  it("the poem is the corpus's 《静夜思》 and the strip is the real states at g = 1", () => {
    expect(CHARS.slice(0, 20).join("")).toBe("床前看月光疑是地上霜举头望山月低头思故乡")
    expect(FILM_NUMBERS.strip).toHaveLength(20)
    expect(READ_FIRST_20).toEqual(FILM_NUMBERS.strip)
  })

  it("the one step chapter 2 draws: old state, this character, new state, with the same tanh(W h + U x)", () => {
    const d = FILM_NUMBERS.demo
    expect(d.char).toBe("月")
    expect(d.now).toEqual(step(netAt(1), d.old, "月"))
    expect(d.now).toEqual(d.shown)
    for (const v of d.now) expect(Math.abs(v)).toBeLessThan(1) // squashed between −1 and 1
  })

  it("g = 0.6: ten steps back, about 0.3% of the signal is left", () => {
    expect(FILM_NUMBERS.small.g).toBe(0.6)
    expect(FILM_NUMBERS.small.nearValue).toBeGreaterThan(0.0025)
    expect(FILM_NUMBERS.small.nearValue).toBeLessThan(0.0035)
    expect(fRemain(analyze(0.6).grad[NEAR])).toBe("0.29%")
    expect(line("small").caption).toContain("0.6")
    expect(line("small").caption).toContain("隔 10 步")
    expect(line("small").caption).toContain("0.3%")
    // every step on the way is smaller than the last (「每一步都在缩小」)
    const g = analyze(0.6).grad
    for (let d = 1; d < g.length; d++) expect(g[d]).toBeLessThan(g[d - 1])
  })

  it("g = 2: thirty steps back the signal is 52 times its start, and it can be bigger than that on the way", () => {
    expect(FILM_NUMBERS.big.g).toBe(2)
    expect(FILM_NUMBERS.big.far).toBe("52 倍")
    expect(line("big").caption).toContain("g 取 2")
    expect(line("big").caption).toContain("30 步")
    expect(line("big").caption).toContain("52 倍")
    expect(FILM_NUMBERS.big.farValue).toBeGreaterThan(50)
  })

  it("g = 0.6: the trace of the swapped first character falls away too (「看不出来」)", () => {
    const k = FILM_NUMBERS.trace06
    expect(k[0]).toBe(1)
    expect(k[FAR]).toBeLessThan(1e-6)
    for (let d = 1; d < k.length; d++) expect(k[d]).toBeLessThan(k[d - 1])
  })

  it("the narration's thirty steps are the lab's FAR, and 40 characters are what the lab reads", () => {
    expect(FAR).toBe(30)
    expect(FILM_NUMBERS.len).toBe(40)
    expect(line("mult").caption).toContain("30 步")
    expect(line("mult").caption).toContain("30 个")
    expect(line("deep").caption).toContain("40 层")
    expect(line("lab").caption).toContain("40 个字")
    expect(read(netAt(1), CHARS)).toHaveLength(40)
  })

  it("the poster is the row of copies with the error's arrow already running back", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.backWord)
    expect(film.poster).toBeLessThan(b.ask)
  })
})
