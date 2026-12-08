/**
 * math/probability: the counts against the corpus they were counted from, the numbers the lesson text and the film
 * quote, the sampling stream against the engine, the likelihood and where it peaks, and both experiments pushed to
 * their ends without NaN.
 */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { rng } from "@/engine"
import { MaxLikelihoodLab, note as likNote, working } from "./MaxLikelihoodLab"
import { NeighborLab, note as nbNote, rows } from "./NeighborLab"
import { probValue, type ProbKey } from "./ProbNumbers"
import { ALL_PAIRS, CORPUS, MING_NEXT, NEIGHBOURS } from "./probability-corpus"
import { CHOSEN, countCorpus, linesOf, type Poem } from "./probability-count"
import {
  DRAW_MAX,
  FEW_N,
  FILM_N,
  MING_N,
  PREDICT_N,
  YUE_ANY,
  best,
  countOf,
  distribution,
  drawCounts,
  drawPositions,
  drawStream,
  drawnShares,
  entryAt,
  gridArgmax,
  hits,
  likelihood,
  log10Likelihood,
  multinomial,
  prob,
  sci,
  shown,
  type Dir,
} from "./probability"

const corpusFile = path.resolve(process.cwd(), "public/data/corpus/tang-wujue.json")
const poems = (JSON.parse(fs.readFileSync(corpusFile, "utf8")) as { poems: Poem[] }).poems
const DIRS: Dir[] = ["next", "prev"]

describe("the counts", () => {
  it("are the corpus's: a recount gives the generated table byte for byte", () => {
    const c = countCorpus(poems)
    expect(CORPUS.poems).toBe(c.poems)
    expect(CORPUS.lines).toBe(c.lines)
    expect(CORPUS.pairs).toBe(c.pairs)
    expect(CORPUS.distinctChars).toBe(c.distinctChars)
    expect(CORPUS.distinctPairs).toBe(c.distinctPairs)
    expect(JSON.parse(JSON.stringify(NEIGHBOURS))).toEqual(c.neighbours)
    expect(MING_NEXT).toBe(c.mingNext)
    expect(ALL_PAIRS.product).toBe(c.allPairsProduct)
    expect(ALL_PAIRS.log10).toBeCloseTo(c.allPairsLog10, 2)
  })

  it("split each poem into five-character lines and count pairs inside a line only", () => {
    expect(linesOf("床前看月光，疑是地上霜。举头望山月，低头思故乡。")).toEqual(["床前看月光", "疑是地上霜", "举头望山月", "低头思故乡"])
    expect(CORPUS.poems).toBe(3656)
    expect(CORPUS.lines).toBe(3656 * 4)
    expect(CORPUS.pairs).toBe(CORPUS.lines * 4)
  })

  it("make every distribution add up to 1, most frequent first", () => {
    for (const c of CHOSEN)
      for (const dir of DIRS) {
        const d = distribution(c, dir)
        expect(d.entries.reduce((s, e) => s + e.p, 0)).toBeCloseTo(1, 12)
        expect(d.entries.reduce((s, e) => s + e.n, 0)).toBe(d.total)
        for (let i = 1; i < d.entries.length; i++) expect(d.entries[i].n).toBeLessThanOrEqual(d.entries[i - 1].n)
        const s = shown(d)
        expect(s.top.reduce((a, e) => a + e.p, 0) + s.other.p).toBeCloseTo(1, 12)
        expect(s.top.length + s.other.kinds).toBe(d.entries.length)
      }
  })

  it("the characters after each 「明」, in order, are the same counts as the 「明」 table", () => {
    const tally = new Map<string, number>()
    for (const c of MING_NEXT) tally.set(c, (tally.get(c) ?? 0) + 1)
    for (const e of distribution("明", "next").entries) expect(tally.get(e.c)).toBe(e.n)
    expect([...MING_NEXT].length).toBe(MING_N)
  })
})

describe("the numbers the text and the film quote", () => {
  it("「明」 is followed by a character 195 times, 56 of them 「月」: 0.29; 86 kinds, 3501 of the corpus's characters never", () => {
    const d = distribution("明", "next")
    expect(d.total).toBe(195)
    expect(d.entries[0]).toMatchObject({ c: "月", n: 56 })
    expect(prob(56 / 195)).toBe("0.29")
    expect(d.entries.length).toBe(86)
    expect(CORPUS.distinctChars - 86).toBe(3501)
    // the three the narration names after 「月」 are among the next most frequent
    expect(d.entries.slice(1, 5).map((e) => e.c)).toEqual(expect.arrayContaining(["年", "镜", "日"]))
  })

  it("no character before: 「月」 is the second of a pair 373 times in 58496, 0.006", () => {
    expect(YUE_ANY.n).toBe(373)
    expect(YUE_ANY.total).toBe(58496)
    expect(prob(YUE_ANY.p)).toBe("0.006")
  })

  it("after 「春」 the most frequent is 「风」, 0.21", () => {
    const d = distribution("春", "next")
    expect(d.entries[0].c).toBe("风")
    expect(prob(d.entries[0].p)).toBe("0.21")
  })

  it("the prediction's reversal: 「明」 before a 「月」 is 56 of 373, 0.15, not 0.29", () => {
    expect(countOf("月", "prev", "明")).toBe(56)
    expect(distribution("月", "prev").total).toBe(373)
    expect(prob(56 / 373)).toBe("0.15")
    // the numerator is the same pair counted from either side
    expect(countOf("月", "prev", "明")).toBe(countOf("明", "next", "月"))
  })

  it("two draws both 「月」, independent: 0.29 × 0.29 ≈ 0.08", () => {
    const p = 56 / 195
    expect(prob(p * p)).toBe("0.08")
  })

  it("every <ProbNum> renders a number", () => {
    const keys: ProbKey[] = ["poems", "pairs", "distinctChars", "mingTotal", "mingYue", "mingKinds", "unseenAfterMing", "pYueMing", "yuePrevTotal", "pMingBeforeYue", "pYueAny", "chunTop", "pChunTop", "filmN", "filmK", "filmMiss", "filmBest", "filmLmax", "filmQ0", "filmL0", "predictN", "predictK", "predictBest", "predictLmax", "fewN", "fewK", "fewBest", "allN", "allBest", "allLmax", "allPairsSci", "exactlyFive"]
    for (const k of keys) expect(probValue(k)).not.toMatch(/NaN|undefined|Infinity/)
    expect(probValue("pMingBeforeYue")).toBe("0.15")
    expect(probValue("allPairsSci")).toMatch(/10⁻⁸⁸¹²⁶$/)
  })
})

describe("sampling", () => {
  it("is the engine's categorical draw, seeded: the same stream every time", () => {
    expect([...drawStream("明", "next")]).toEqual([...drawStream("明", "next")])
    expect(drawStream("明", "next").length).toBe(DRAW_MAX)
  })

  it("the film's pointer positions fall in the segment of the very entry the engine drew", () => {
    for (const c of CHOSEN)
      for (const dir of DIRS) {
        const s = drawStream(c, dir)
        const u = drawPositions(c, dir, 500)
        u.forEach((x, i) => expect(entryAt(c, dir, x)).toBe(s[i]))
      }
    // and they are what Rng.categorical consumed: one uniform number a draw
    const d = distribution("明", "next")
    const r = rng(20261208)
    const again = Array.from({ length: 50 }, () => r.categorical(d.entries.map((e) => e.n)))
    expect(again).toEqual([...drawStream("明", "next").slice(0, 50)])
  })

  it("this stream: ten draws give two 「月」; two thousand give 0.28 against 0.29", () => {
    expect(drawCounts("明", "next", 10)[0]).toBe(2)
    expect(prob(drawnShares("明", "next", 2000).top[0])).toBe("0.28")
  })

  it("the first draw is not 「月」 (the film's 「不会每次都是它」 shows it)", () => {
    expect(distribution("明", "next").entries[drawStream("明", "next")[0]].c).not.toBe("月")
  })

  it("exactly five of ten at 0.5 has probability 0.25 (the quiz)", () => {
    expect(prob(multinomial([5, 5], [0.5, 0.5]))).toBe("0.25")
    expect(multinomial([5, 5], [0.5, 0.5])).toBeCloseTo(252 / 1024, 12)
  })
})

describe("the likelihood", () => {
  it("is the product of the observations' probabilities", () => {
    for (const n of [1, 5, 20, 50]) {
      const q = 0.37
      let p = 1
      for (const c of [...MING_NEXT].slice(0, n)) p *= c === "月" ? q : 1 - q
      expect(likelihood(q, n)).toBeCloseTo(p, 14)
      expect(likelihood(q, n) / p).toBeCloseTo(1, 9)
    }
  })

  it("peaks at the counted share k/n, for every n", () => {
    for (let n = 1; n <= MING_N; n++) {
      const b = best(n)
      expect(b.q).toBe(hits(n) / n)
      expect(Math.abs(gridArgmax(n, 2000) - b.q)).toBeLessThanOrEqual(0.0005 + 1e-12)
    }
  })

  it("the film's twenty: six 「月」, 9.5 × 10⁻⁷ at 0.5, the peak 4.9 × 10⁻⁶ at 0.3", () => {
    expect(hits(FILM_N)).toBe(6)
    expect(sci(log10Likelihood(0.5, FILM_N))).toBe("9.5 × 10⁻⁷")
    expect(best(FILM_N).q).toBe(0.3)
    expect(sci(best(FILM_N).log10)).toBe("4.9 × 10⁻⁶")
    // 「约百万分之一」「约百万分之五」
    expect(likelihood(0.5, FILM_N)).toBeGreaterThan(0.9e-6)
    expect(likelihood(0.5, FILM_N)).toBeLessThan(1.1e-6)
    expect(best(FILM_N).L).toBeGreaterThan(4.5e-6)
    expect(best(FILM_N).L).toBeLessThan(5.5e-6)
  })

  it("the prediction: the first 100 are also three in ten, and their peak is far lower (3.0 × 10⁻²⁷)", () => {
    expect(hits(PREDICT_N)).toBe(30)
    expect(best(PREDICT_N).q).toBe(0.3)
    expect(sci(best(PREDICT_N).log10)).toBe("3.0 × 10⁻²⁷")
    expect(best(PREDICT_N).log10).toBeLessThan(best(FILM_N).log10 - 20)
  })

  it("more data never raises the peak: every observation multiplies in a number no bigger than 1", () => {
    for (let n = 2; n <= MING_N; n++) expect(best(n).log10).toBeLessThanOrEqual(best(n - 1).log10 + 1e-12)
  })

  it("the first ten have only one 「月」; all 195 peak at 56 / 195", () => {
    expect(hits(FEW_N)).toBe(1)
    expect(best(FEW_N).q).toBe(0.1)
    expect(best(MING_N).q).toBe(56 / 195)
  })

  it("is 0 at 0 and at 1 once both kinds are in the data", () => {
    expect(likelihood(0, 20)).toBe(0)
    expect(likelihood(1, 20)).toBe(0)
    expect(likelihood(1, 1)).toBe(1)
  })

  it("the counted model's whole-corpus product underflows to 0 in float64", () => {
    expect(ALL_PAIRS.product).toBe(0)
    expect(ALL_PAIRS.log10).toBeLessThan(-324)
  })

  it("formats from the log, so tiny values never underflow, and rounds the mantissa over", () => {
    expect(sci(-Infinity)).toBe("0")
    expect(sci(Math.log10(0.0387))).toBe("0.039")
    expect(sci(Math.log10(9.96e-7))).toBe("1.0 × 10⁻⁶")
    expect(sci(-500.2)).toBe("6.3 × 10⁻⁵⁰¹")
  })
})

describe("the experiments", () => {
  it("marks the better slider step when the curve peaks halfway between two steps", () => {
    for (const [n, lower, upper] of [[8, 0.12, 0.13], [32, 0.37, 0.38]]) {
      expect(likNote(lower, n).tone).toBe("neutral")
      expect(likNote(upper, n).text).toContain("滑条上似然最高的一档")
    }
  })

  it("say the state in words without NaN, everywhere", () => {
    for (const c of CHOSEN)
      for (const dir of DIRS)
        for (const n of [1, 2, 10, 20, 999, DRAW_MAX]) {
          expect(nbNote(c, dir, n)).not.toMatch(/NaN|undefined|Infinity/)
          for (const r of rows(c, dir, n)) {
            expect(Number.isFinite(r.p) && Number.isFinite(r.drawn)).toBe(true)
          }
        }
    for (const q of [0, 0.01, 0.29, 0.3, 0.5, 0.99, 1])
      for (const n of [1, 2, 10, 20, 100, MING_N]) {
        expect(likNote(q, n).text).not.toMatch(/NaN|undefined|Infinity/)
        expect(working(q, n)).not.toMatch(/NaN|undefined|Infinity/)
      }
    expect(likNote(1, 1).tone).toBe("good")
    expect(likNote(0, 20).tone).toBe("bad")
    expect(likNote(1, 20).tone).toBe("bad")
    expect(likNote(0.3, 20).tone).toBe("good")
    expect(working(0.5, 20)).toBe("0.50⁶ × 0.50¹⁴ ≈ 9.5 × 10⁻⁷")
  })

  it("open on 「明」 after, twenty draws, and on the knob at 0.5 with twenty 「明」", () => {
    const { container } = render(
      <TooltipProvider>
        <NeighborLab />
        <MaxLikelihoodLab />
      </TooltipProvider>,
    )
    const text = container.textContent ?? ""
    expect(text).toContain("「明」后面有字的地方一共 195 处")
    expect(text).toContain("0.50⁶ × 0.50¹⁴ ≈ 9.5 × 10⁻⁷")
    expect(text).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
