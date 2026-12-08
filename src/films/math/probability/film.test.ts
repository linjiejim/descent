/**
 * The numbers the 概率与分布 film shows and says, against the lesson's counts and functions
 * (src/widgets/math/probability.ts): the film draws every cell, bar, pointer and curve from them, and these are the
 * ones the narration names. Also: the film does not answer either prediction on the page.
 */
import { describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { createElement } from "react"
import { CORPUS, FILM_N, FILM_Q0, YUE_ANY, best, distribution, drawPositions, drawStream, entryAt, gridArgmax, log10Likelihood, prob, sci } from "@/widgets/math/probability"
import { FILM_NUMBERS, film, knobAt } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const b = film.timing.beats
const spoken = script.lines.map((l) => l.text + ("caption" in l && l.caption ? l.caption : "")).join("")

describe("概率与分布 film: the numbers on screen are the counts'", () => {
  it("3600 多首, 195 处, 56 处是「月」, 56 ÷ 195 ≈ 0.29, about 29%", () => {
    expect(FILM_NUMBERS.poems).toBe(CORPUS.poems)
    expect(CORPUS.poems).toBeGreaterThan(3600)
    expect(CORPUS.poems).toBeLessThan(3700)
    expect(line("count").caption).toContain("3600 多首")
    expect(FILM_NUMBERS.mingTotal).toBe(195)
    expect(FILM_NUMBERS.yue).toBe(56)
    expect(line("count2").caption).toContain("195 处")
    expect(line("count2").caption).toContain("56 处")
    expect(FILM_NUMBERS.pYue).toBe("0.29")
    expect(line("ratio").caption).toContain("56 ÷ 195 ≈ 0.29")
    expect(Math.round((56 / 195) * 100)).toBe(29)
  })

  it("八十六种字, and the three named are among the most frequent after 「月」", () => {
    expect(FILM_NUMBERS.kinds).toBe(86)
    expect(line("many").text).toContain("八十六种")
    expect(line("many").caption).toContain("86 种")
    const next = FILM_NUMBERS.rows.slice(1, 5).map((r) => r.c)
    for (const c of ["年", "镜", "日"]) {
      expect(line("many").text).toContain(`「${c}」`)
      expect(next).toContain(c)
    }
    // the rows add up to 1
    expect(FILM_NUMBERS.rows.reduce((s, r) => s + r.p, 0)).toBeCloseTo(1, 12)
  })

  it("the pointers land where the engine's draws land; ten draws, two 「月」; two thousand, 0.28", () => {
    const u = drawPositions("明", "next", 10)
    const s = drawStream("明", "next")
    const d = distribution("明", "next")
    u.forEach((x, i) => {
      expect(entryAt("明", "next", x)).toBe(s[i])
      expect(FILM_NUMBERS.tenDraws[i]).toBe(d.entries[s[i]].c)
    })
    expect(FILM_NUMBERS.tenYue).toBe(2)
    expect(line("draws").caption).toContain("抽 10 个字，「月」只有 2 个")
    expect(FILM_NUMBERS.share2000).toBe("0.28")
    expect(line("draws").caption).toContain("2000 个，「月」占 0.28")
    // 「不会每次都是它」: the first draw shown is not 「月」
    expect(FILM_NUMBERS.tenDraws[0]).not.toBe("月")
  })

  it("no character before: 0.006; after 「明」: 0.29; after 「春」: 「风」 0.21", () => {
    expect(FILM_NUMBERS.pAny).toBe(prob(YUE_ANY.p))
    expect(FILM_NUMBERS.pAny).toBe("0.006")
    expect(line("any").caption).toContain("0.006")
    expect(line("given").caption).toContain("0.29")
    expect(FILM_NUMBERS.chunTop).toBe("风")
    expect(FILM_NUMBERS.pChunTop).toBe("0.21")
    expect(line("given").caption).toContain("「风」，约 0.21")
  })

  it("independent draws multiply: 0.29 × 0.29 ≈ 0.08 on the square", () => {
    expect(FILM_NUMBERS.square).toBe("0.08")
  })

  it("the twenty 「明」: six 「月」, fourteen others; 0.5 → 9.5 × 10⁻⁷ (约百万分之一), 0.3 → 4.9 × 10⁻⁶ (约百万分之五), the peak", () => {
    expect(FILM_NUMBERS.filmObs.length).toBe(20)
    expect(FILM_NUMBERS.filmK).toBe(6)
    expect(line("data").caption).toContain("最前面 20 处")
    expect(line("data").caption).toContain("6 处接「月」，14 处")
    expect(FILM_NUMBERS.l05).toBe(sci(log10Likelihood(FILM_Q0, FILM_N)))
    expect(FILM_NUMBERS.l05).toBe("9.5 × 10⁻⁷")
    expect(line("values").caption).toContain("0.5，似然约是 9.5 × 10⁻⁷")
    expect(FILM_NUMBERS.lPeak).toBe("4.9 × 10⁻⁶")
    expect(line("values2").caption).toContain("0.3，升到约 4.9 × 10⁻⁶")
    expect(FILM_NUMBERS.qPeak).toBe(0.3)
    expect(gridArgmax(FILM_N)).toBeCloseTo(0.3, 3)
    expect(line("mle").caption).toContain("20 处里 6 处，0.3")
  })

  it("the knob is where the narration says: 0.5 at 「旋钮在零点五」, the peak from 「零点三」", () => {
    expect(knobAt(b.q05, b)).toBeCloseTo(FILM_Q0, 9)
    expect(knobAt(b.l05, b)).toBeCloseTo(FILM_Q0, 9)
    expect(knobAt(b.q03, b)).toBeCloseTo(FILM_NUMBERS.qPeak, 9)
    expect(knobAt(b.l03, b)).toBeCloseTo(FILM_NUMBERS.qPeak, 2)
    expect(knobAt(b.peak, b)).toBeCloseTo(FILM_NUMBERS.qPeak, 9)
    expect(knobAt(b.share, b)).toBeCloseTo(FILM_NUMBERS.qPeak, 9)
    // the knob stays on the slider's range
    for (let t = b.knob; t < film.timing.duration; t += 0.25) {
      const q = knobAt(t, b)
      expect(q).toBeGreaterThanOrEqual(0)
      expect(q).toBeLessThanOrEqual(1)
    }
  })

  // renders a frame every half second: past vitest's 5 s default when the whole suite runs on a busy machine
  it("does not answer the predictions: no 「月」-before-「明」 reversal, no peak height for any other batch", { timeout: 60_000 }, () => {
    // prediction 1: 「月」 preceded by 「明」 is 56 of 373, 0.15
    expect(spoken).not.toContain("0.15")
    expect(spoken).not.toContain("373")
    expect(spoken).not.toContain("零点一五")
    // prediction 2: the first 100 peak at 3.0 × 10⁻²⁷
    expect(spoken).not.toContain("100 处")
    expect(spoken).not.toContain("一百处")
    expect(spoken).not.toContain("10⁻²⁷")
    const shown = new Set<string>()
    for (let t = 0; t <= film.timing.duration; t += 0.5) {
      const { container } = render(createElement(film.Stage, { t, b, still: false }))
      shown.add(container.textContent ?? "")
      cleanup()
    }
    const all = [...shown].join("\n")
    expect(all).not.toContain("0.15")
    expect(all).not.toContain("373")
    expect(all).not.toContain(sci(best(100).log10))
    expect(all).not.toContain(sci(best(195).log10))
  })

  it("the poster is the distribution read as probabilities, with 分布 on screen", () => {
    expect(film.poster).toBeGreaterThan(b.distWord)
    expect(film.poster).toBeLessThan(b.sum)
  })
})
