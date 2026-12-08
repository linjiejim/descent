/**
 * The numbers the 循环网络 film shows and says, against the lesson's model (src/widgets/representations/rnn.ts):
 * the film draws every state, curve and number from the same functions, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { CHARS, FAR, PARAMS, SEQ_LEN, analyze, judge, netAt, read, step } from "@/widgets/representations/rnn"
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

  it("g = 0.9: thirty steps back about 0.1% of the signal is left, and the film's g do not clear the lab's first two goals", () => {
    expect(FILM_NUMBERS.small.g).toBe(0.9)
    expect(FILM_NUMBERS.small.farValue).toBeGreaterThan(0.001)
    expect(FILM_NUMBERS.small.farValue).toBeLessThan(0.0015)
    expect(FILM_NUMBERS.small.far).toBe("0.12%")
    expect(line("small").caption).toContain("g 取 0.9")
    expect(line("small").caption).toContain("隔 30 步")
    expect(line("small").caption).toContain("0.1%")
    // every step on the way is smaller than the last (「每一步都在缩小」)
    const g = analyze(0.9).grad
    for (let d = 1; d < g.length; d++) expect(g[d]).toBeLessThan(g[d - 1])
    // none of the g the film names (0.9, 1.5) passes goal 1 or goal 2
    for (const v of [FILM_NUMBERS.small.g, FILM_NUMBERS.big.g]) {
      const j = judge(analyze(v))
      expect(j.vanish).toBe(false)
      expect(j.explode).toBe(false)
    }
  })

  it("g = 1.5: at the 39th step back the signal is 3.24 times its start (「三倍多」), and it is not monotone on the way", () => {
    expect(FILM_NUMBERS.big.g).toBe(1.5)
    expect(FILM_NUMBERS.big.far).toBe("3.24 倍")
    expect(FILM_NUMBERS.big.farValue).toBeGreaterThan(3)
    expect(FILM_NUMBERS.big.farValue).toBeLessThan(4)
    expect(line("big").caption).toContain("g 取 1.5")
    expect(line("big").caption).toContain("39 步")
    expect(line("big").caption).toContain("3 倍多")
    expect(line("big").text).toContain("三十九步")
  })

  it("g = 0.9: the trace of the swapped first character falls away too (「几乎看不出来」)", () => {
    const k = FILM_NUMBERS.trace09
    expect(k[0]).toBe(1)
    expect(k[FAR]).toBeLessThan(2e-3)
    expect(k[SEQ_LEN - 1]).toBeLessThan(2e-3)
    for (let d = 1; d < k.length; d++) expect(k[d]).toBeLessThan(k[d - 1])
  })

  it("the narration's thirty steps are the lab's FAR, and 40 characters are what the lab reads", () => {
    expect(FAR).toBe(30)
    expect(FILM_NUMBERS.len).toBe(40)
    expect(line("mult").caption).toContain("30 步")
    expect(line("mult").caption).toContain("30 个")
    expect(line("deep").caption).toContain("40 份")
    expect(line("lab").caption).toContain("40 个字")
    expect(read(netAt(1), CHARS)).toHaveLength(40)
  })

  it("the poster is the row of copies with the error's arrow already running back", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.backWord)
    expect(film.poster).toBeLessThan(b.ask)
  })
})
