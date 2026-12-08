/**
 * The numbers the 什么时候不需要深度学习 film says and shows, against the lab's own data and models
 * (src/widgets/classic): the film draws every curve and number from them, and these are the ones the narration names.
 */
import { describe, expect, it } from "vitest"
import { SIZES, TEST_ROWS, caseById, bestOf, type MethodResult } from "@/widgets/classic/which-model"
import { now } from "@/widgets/classic/which-runner"
import { IMAGENET, SP, film, filmNumbers } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => l.text).join("")

describe("什么时候不需要深度学习 film: the numbers are the lab's", () => {
  const n = filmNumbers()

  it("算运费: 300 orders, 1000 new ones, 1.14 yuan off, 4.12 after the table changes", () => {
    expect(n.feeOrders).toBe(300)
    expect(line("fee").text).toContain("三百条")
    expect(line("fee").caption).toContain("300 条")
    expect(n.feeTest).toBe(1000)
    expect(line("feeErr").text).toContain("一千条各区域的新订单")
    expect(n.feeErr).toBe("1.14")
    expect(line("feeErr").text).toContain("一点一四元")
    expect(line("feeErr").caption).toContain("1.14 元")
    expect(n.feeErrNew).toBe("4.12")
    expect(line("feeChange").text).toContain("四点一二元")
    expect(line("feeChange").caption).toContain("4.12 元")
  })

  it("猜续订: the first cut is 上月登录不到 10 天, 28% against 82%", () => {
    expect(n.renewRoot.col).toBe("上月登录天数")
    expect(n.renewRoot.thr).toBe(9.5)
    expect(n.renewLow).toBe("28%")
    expect(n.renewHigh).toBe("82%")
    expect(line("step").text).toContain("不到十天")
    expect(line("step").text).toContain("至少十天")
    expect(n.renewGroups.root).toEqual([664, 1336])
    expect(n.renewGroups.left).toEqual([391, 273])
    expect(n.renewGroups.right).toEqual([1186, 150])
    expect(line("step").text).toContain("百分之二十八")
    expect(line("step").text).toContain("百分之八十二")
    expect(line("step").caption).toContain("28%")
    expect(line("step").caption).toContain("82%")
  })

  it("估销量: 20 days, 1200-odd knobs, 1.26 cups on the trained days, 19.24 on unseen ones", () => {
    expect(n.salesDays).toBe(20)
    expect(line("few").text).toContain("二十天")
    expect(n.knobs).toBeGreaterThanOrEqual(1200)
    expect(n.knobs).toBeLessThan(1300)
    expect(line("memo").text).toContain("一千两百多个旋钮")
    expect(n.salesTrainErr).toBe("1.26")
    expect(line("memo").text).toContain("一点二六杯")
    expect(line("memo").caption).toContain("1.26 杯")
    expect(n.salesTestErr).toBe("19.24")
    expect(line("fail").text).toContain("十九点二四杯")
    expect(line("fail").caption).toContain("19.24 杯")
    expect(n.salesUnseen).toBe(TEST_ROWS.sales)
    // the scatter's axes reach SP.max: nothing is squeezed onto the frame
    expect(n.salesExtent).toBeLessThanOrEqual(SP.max)
  })

  it("听故障: 64 samples, a faulty waveform, and the feature tells it from a calm one", () => {
    expect(n.waveLen).toBe(64)
    expect(line("wave").text).toContain("六十四个点")
    expect(n.waveFaulty).toBe(true)
    expect(Number(n.roughFaulty)).toBeGreaterThan(2 * Number(n.roughCalm))
    // the network the film shows says 「有故障」 for this waveform
    expect(n.netSaysFaulty).toBe(true)
  })

  it("2012: the figures are the paper's (Krizhevsky et al.: 15.3% against 26.2%, top-5)", () => {
    expect(IMAGENET).toEqual({ year: 2012, net: 15.3, second: 26.2 })
    expect(line("imagenet").text).toContain("百分之十五点三")
    expect(line("imagenet").text).toContain("百分之二十六点二")
    expect(line("imagenet").text).toContain("五个候选类别")
    expect(line("imagenet").text).toContain("七个深度神经网络")
  })

  it("the sources' figures as the narration says them", () => {
    expect(line("bench").caption).toContain("2022 年")
    expect(line("bench").caption).toContain("45 个")
    expect(line("bench").caption).toContain("1 万行")
    expect(line("change").caption).toContain("2025 年")
    expect(line("change").text).toContain("结论还在变")
  })

  it("names the lab's cases and button as the page does", () => {
    for (const title of ["算运费", "猜续订", "估销量", "听故障"]) expect(line("todo1").text).toContain(title)
    expect(line("todo2").text).toContain("检验")
    expect(line("todo2").text).toContain("留出数据上")
  })

  it("does not answer the prediction: it never counts the cases the network wins", () => {
    // the prediction asks in how many of the four cases the network scores best; the film gives the rules only
    expect(all).not.toMatch(/只有一个|一个案子|四个案子里.*神经网络/)
    // and it never shows the renewal or the waveform case's scores
    const bestRenew = bestOf(caseById("renew"), (["linear", "trees", "net"] as const).map((m) => now("renew", false, m) as MethodResult))
    expect(bestRenew).toBe("trees")
  })

  it("the poster is the four cards with the four questions", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.q4)
    expect(film.poster).toBeLessThan(b.fee - 0.4)
    expect(SIZES.fee[0]).toBe(300)
  })
})
