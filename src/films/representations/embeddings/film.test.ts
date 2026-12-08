/**
 * The numbers the 把意思变成坐标 film shows and says, against the lesson's own data (src/widgets/representations/):
 * the cards, the table, the loss chart and the counts are drawn from the stored vectors and numbers.ts, and these
 * are the moments the narration names.
 */
import { describe, expect, it } from "vitest"
import { EMBED_NUMBERS as N } from "@/widgets/representations/numbers"
import { LAB_TITLE as NEAR } from "@/widgets/representations/NearLab"
import { LAB_TITLE as PLUS, METHOD_LABEL } from "@/widgets/representations/PlusLab"
import { f2 } from "@/widgets/representations/format"
import { SNAPSHOT_EPOCHS, gridCos, gridIndex } from "@/widgets/representations/filmdata"
import { ANSWER_DOT, ORIGIN, P as SKETCH_P, UNIT_R, CARD_CHARS, CARD_DIMS, DECOY_DOT, DING, FILM_NUMBERS, LOSS_POINTS, OTHERS, film, sketchCos, slotValues, snapshotAt } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}

describe("把意思变成坐标 film: what it says is what it shows", () => {
  it("3048 characters, 64 numbers each", () => {
    expect(FILM_NUMBERS.vocab).toBe(3048)
    expect(line("hand").caption).toContain("3048 个")
    expect(FILM_NUMBERS.dim).toBe(64)
    expect(line("term").caption).toContain("64 个数")
    expect(line("hand").text).toContain("三千零四十八个")
    expect(line("term").text).toContain("六十四个数")
  })

  it("the cards' numbers are the run's: random at the start, trained at the end, rolling over in between", () => {
    expect(CARD_CHARS).toEqual(["春", "山", "酒", "三"])
    for (const ch of CARD_CHARS) {
      const start = slotValues(ch, 0)
      const end = slotValues(ch, 1)
      expect(start).toHaveLength(CARD_DIMS)
      expect(start).not.toEqual(end)
      for (const v of [...start, ...end]) expect(v).toMatch(/^[−0-9.]+$/)
    }
  })

  it("window 2, the line 床前看月光, four pairs, 172 万多对 from 17590 poems", () => {
    expect(FILM_NUMBERS.window).toBe(2)
    expect(line("winTerm").caption).toContain("窗口是 2")
    expect(line("line").text).toContain("床前看月光")
    expect(line("pairs").caption).toContain("4 个配对")
    expect(line("all").caption).toContain(`${FILM_NUMBERS.poems} 首`)
    expect(line("all").text).toContain("一万七千多首")
    expect(Math.floor(FILM_NUMBERS.pairs / 1e4)).toBe(172)
    expect(line("all").caption).toContain("172 万多对")
    expect(line("all").text).toContain("一百七十二万多对")
  })

  it("the start loss −ln(1/3048) = 8.02, ten epochs down to 6.30, not zero", () => {
    expect(FILM_NUMBERS.startLoss).toBe("8.02")
    expect(FILM_NUMBERS.firstLoss).toBe("8.02")
    expect(line("start2").caption).toContain("8.02")
    expect(line("start2").text).toContain("八点零二")
    expect(line("end").text).toContain("最后一轮训练中的平均损失")
    expect(FILM_NUMBERS.lastLoss).toBe("6.30")
    expect(line("end").caption).toContain("6.30")
    expect(line("end").text).toContain("六点三")
    expect(LOSS_POINTS).toHaveLength(11)
    expect(Math.min(...LOSS_POINTS)).toBeGreaterThan(6)
    for (let i = 1; i < LOSS_POINTS.length; i++) expect(LOSS_POINTS[i]).toBeLessThan(LOSS_POINTS[i - 1])
  })

  it("春 and 秋 share six of their ten commonest neighbours", () => {
    expect(FILM_NUMBERS.sharedContext).toHaveLength(6)
    expect(FILM_NUMBERS.sharedContext.sort()).toEqual(["风", "草", "色", "日", "山", "水"].sort())
  })

  it("the table: blank before training, blocks after one epoch, between-group cells dim by epoch 10", () => {
    expect(SNAPSHOT_EPOCHS).toEqual([0, 1, 2, 5, 10])
    expect(line("grid").text).toContain("十六个字")
    expect(line("grid").caption).toContain("16 个字")
    const c0 = gridCos(0)
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (i !== j) expect(Math.abs(c0[i][j])).toBeLessThan(0.45)
    const at = (s: number) => {
      const c = gridCos(s)
      let w = 0
      let nw = 0
      let a = 0
      let na = 0
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (i !== j) (Math.floor(i / 4) === Math.floor(j / 4) ? ((w += c[i][j]), nw++) : ((a += c[i][j]), na++))
      return { w: w / nw, a: a / na }
    }
    expect(at(1).w).toBeGreaterThan(at(1).a + 0.3)
    expect(at(4).a).toBeLessThan(at(1).a)
    expect(line("grow").text).toContain("训练一轮")
    expect(line("grow").text).toContain("训练到十轮")
  })

  it("the table's snapshots follow the narration: 0 → 1 at 训练一轮 → 2, 5, 10 by 训练到十轮", () => {
    expect(snapshotAt(b.grid, b)).toEqual({ from: 0, to: 0, k: 0 })
    expect(snapshotAt(b.r1 + 1, b)).toMatchObject({ from: 1, to: 1 })
    const last = snapshotAt(b.r10 + 3, b)
    expect(last).toMatchObject({ from: 4, to: 4 })
    const seen = new Set<number>()
    for (let t = b.grid; t < b.spring; t += 0.1) {
      const s = snapshotAt(t, b)
      seen.add(s.from)
      seen.add(s.to)
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4])
  })

  it("春 and 秋: −0.06 before, 0.62 after, the numbers on screen and in the narration", () => {
    expect(FILM_NUMBERS.springAutumn).toEqual({ before: "−0.06", after: "0.62" })
    expect(line("spring").caption).toContain("−0.06")
    expect(line("spring").caption).toContain("0.62")
    expect(f2(gridCos(0)[gridIndex("春")][gridIndex("秋")])).toBe("−0.06")
    expect(f2(gridCos(4)[gridIndex("春")][gridIndex("秋")])).toBe("0.62")
    expect(b.fromVal).toBeLessThan(b.toVal)
  })

  it("the lists the narration names are inside the nearest eight, in the nearest five that the screen shows or not", () => {
    const L = N.neighbours as unknown as Record<string, { after: [string, number][] }>
    const text = line("lists").text
    expect(text).toContain("有秋、梅、莺")
    expect(text).toContain("有峰、岳、林")
    expect(text).toContain("有酿、醉、樽")
    const top8 = (ch: string) => L[ch].after.slice(0, 8).map(([c]) => c)
    for (const c of "秋梅莺") expect(top8("春")).toContain(c)
    for (const c of "峰岳林") expect(top8("山")).toContain(c)
    for (const c of "酿醉樽") expect(top8("酒")).toContain(c)
    // the screen shows the nearest five, and marks the named ones that are among them
    for (const c of "秋梅莺") expect(L["春"].after.slice(0, 5).map(([x]) => x)).toContain(c)
    for (const c of "峰岳林") expect(L["山"].after.slice(0, 5).map(([x]) => x)).toContain(c)
    for (const c of "酿醉樽") expect(L["酒"].after.slice(0, 5).map(([x]) => x)).toContain(c)
  })

  it("the table shows epoch 0 while the number on the right says −0.06, epoch 10 when it says 0.62", () => {
    expect(snapshotAt(b.fromVal + 0.3, b)).toEqual({ from: 0, to: 0, k: 0 })
    expect(snapshotAt(b.toVal + 0.3, b)).toEqual({ from: 4, to: 4, k: 0 })
  })

  it("the sketch: from its origin the answer dot points the way 乙 − 甲 + 丙 does, a nearer dot does not, no other dot beats it", () => {
    const best = sketchCos(DING, ANSWER_DOT)
    expect(best).toBeGreaterThan(0.9999)
    const dist = (p: readonly [number, number]) => Math.hypot(p[0] - DING[0], p[1] - DING[1])
    expect(dist(DECOY_DOT)).toBeLessThan(dist(ANSWER_DOT))
    expect(sketchCos(DING, DECOY_DOT)).toBeLessThan(best)
    for (const p of OTHERS) expect(sketchCos(DING, p)).toBeLessThan(best)
  })

  it("the sketch: 甲, 乙, 丙 are drawn the same length from the origin", () => {
    for (const p of Object.values(SKETCH_P)) expect(Math.hypot(p[0] - ORIGIN[0], p[1] - ORIGIN[1])).toBeCloseTo(UNIT_R, 0)
  })

  it("304 questions, written in advance", () => {
    expect(FILM_NUMBERS.questions).toBe(304)
    expect(line("ours").caption).toContain("304 道题")
    expect(line("ours").text).toContain("三百零四道题")
  })

  it("the closing card names the two experiments as the page does", () => {
    expect(line("todo1").text).toContain(`叫${NEAR}`)
    expect(line("todo3").text).toContain(`叫${PLUS}`)
    expect(line("todo4").text).toContain("只看丙，不加不减")
    expect(METHOD_LABEL.near).toBe("只看丙，不加不减")
    expect(line("todo1").text).toContain("训练前和训练后")
  })

  it("the film's beats are in the order the narration says them", () => {
    const order = ["hook", "ctx", "task", "cos", "paper", "todo1"]
    for (let i = 1; i < order.length; i++) expect(b[order[i]]).toBeGreaterThan(b[order[i - 1]])
    // the start (all equal, 8.02) is shown before the first update moves the numbers
    expect(b.flat).toBeLessThan(b.start8)
    expect(b.start8).toBeLessThan(b.nudge)
    expect(b.ans).toBeLessThan(b.lossWord)
    expect(b.carry).toBeLessThan(b.calc)
    expect(b.pair1).toBeLessThan(b.pair2)
    expect(b.pair3).toBeLessThan(b.pair4)
    expect(b.pair4).toBeLessThan(b.pairsAll)
  })

  it("the film is 3 to 4.5 minutes, six chapters", () => {
    expect(film.timing.duration).toBeGreaterThan(150)
    expect(film.timing.duration).toBeLessThan(270)
    expect(film.chapters).toHaveLength(6)
  })
})
