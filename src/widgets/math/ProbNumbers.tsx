import { CORPUS, FEW_N, FILM_N, FILM_Q0, PREDICT_N, YUE_ANY, best, countOf, distribution, drawCounts, drawnShares, knob, log10Likelihood, multinomial, prob, sci } from "./probability"
import { ALL_PAIRS } from "./probability-corpus"

/*
 * Numbers the math/probability text quotes, computed from the same counts and functions as the experiments and the
 * film, so the prose cannot drift from what the widgets show. <ProbNum k="pYueMing" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const ming = distribution("明", "next")
  const yuePrev = distribution("月", "prev")
  const chun = distribution("春", "next")
  const film = best(FILM_N)
  const pred = best(PREDICT_N)
  const few = best(FEW_N)
  const all = best(Number.MAX_SAFE_INTEGER)
  const mingYue = countOf("明", "next", "月")
  cache = {
    poems: String(CORPUS.poems),
    pairs: String(CORPUS.pairs),
    distinctChars: String(CORPUS.distinctChars),
    // 「明」 and 「月」
    mingTotal: String(ming.total),
    mingYue: String(mingYue),
    mingKinds: String(ming.entries.length),
    unseenAfterMing: String(CORPUS.distinctChars - ming.entries.length),
    pYueMing: prob(mingYue / ming.total),
    yuePrevTotal: String(yuePrev.total),
    pMingBeforeYue: prob(countOf("月", "prev", "明") / yuePrev.total),
    pYueAny: prob(YUE_ANY.p),
    chunTop: chun.entries[0].c,
    pChunTop: prob(chun.entries[0].p),
    // the likelihood
    filmN: String(film.n),
    filmK: String(film.k),
    filmMiss: String(film.n - film.k),
    filmBest: knob(film.q),
    filmLmax: sci(film.log10),
    filmQ0: knob(FILM_Q0),
    filmL0: sci(log10Likelihood(FILM_Q0, FILM_N)),
    predictN: String(pred.n),
    predictK: String(pred.k),
    predictBest: knob(pred.q),
    predictLmax: sci(pred.log10),
    fewN: String(few.n),
    fewK: String(few.k),
    fewBest: knob(few.q),
    allN: String(all.n),
    allBest: knob(all.q),
    allLmax: sci(all.log10),
    // the whole corpus, scored by the counted model
    allPairsSci: sci(ALL_PAIRS.log10),
    // the experiment's draws after 「明」: the first ten, the first two thousand
    tenDrawsYue: String(drawCounts("明", "next", 10)[0]),
    share2000: prob(drawnShares("明", "next", 2000).top[0]),
    // how many more zeros after the decimal point the prediction's bigger batch has at its peak: 10⁻⁶ → 10⁻²⁷
    predictZeros: String(Math.floor(film.log10) - Math.floor(pred.log10)),
    // the sampling quiz: exactly 5 「月」 in 10 draws at 0.5
    exactlyFive: prob(multinomial([5, 5], [0.5, 0.5])),
  }
  return cache
}

export type ProbKey = keyof ReturnType<typeof values>

export function probValue(k: ProbKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`ProbNum: no number called ${k}`)
  return v
}

/** One number from this lesson's counts, inline in the text. */
export function ProbNum({ k }: { k: ProbKey }) {
  return <span className="tabular">{probValue(k)}</span>
}
