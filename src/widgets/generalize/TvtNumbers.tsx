import { DATA_RECIPE, HONEST, RADII, REPORT, ROWS, SPLITS, coinFlipPick, outsideBumps, outsideFlipped, scores, seenInTraining, type Model } from "./tvt"
import { ALARM_GOAL, ALARM_RECIPE, ALL_GOOD, THRESHOLD, countsAt, ratesOf } from "./tvt-alarm"
import { num, pct, pct0 } from "./tvt-format"
import { useModels } from "./tvt-store"

/*
 * Numbers the 「怎么算学会了」 text quotes, from the same data, models and experiments as the widgets and the film, so
 * the prose cannot drift from what the experiments show. <TvtNum k="reportVal" /> in the MDX. The ones that need a
 * trained model show 「…」 for the moment it takes to train it (tvt-store.ts); the tests compute them all directly.
 */

/** The models the text quotes: the report's, the one validation picks once the split is fixed, and the report's radius on that split. */
export const QUOTED = [REPORT, HONEST, { mode: HONEST.mode, radius: REPORT.radius }]

export function plainValues(): Record<string, string> {
  const coin = coinFlipPick()
  const def = ratesOf(countsAt(THRESHOLD.start))
  return {
    items: String(DATA_RECIPE.items),
    repeats: String(DATA_RECIPE.repeats),
    rows: String(ROWS.length),
    valRows: String(SPLITS.row.val.length),
    seenVal: String(seenInTraining("row", "val").length),
    seenTest: String(seenInTraining("row", "test").length),
    reportRadius: num(REPORT.radius),
    honestRadius: num(HONEST.radius),
    coinN: String(coin.valAcc.length),
    coinVal: pct0(coin.bestVal),
    coinTest: pct0(coin.bestTest),
    rate: pct0(ALARM_RECIPE.rate),
    allGood: pct(ratesOf(ALL_GOOD).accuracy),
    startT: THRESHOLD.start.toFixed(1),
    startAcc: pct(def.accuracy),
    startRecall: pct(def.recall),
    startPrecision: pct(def.precision ?? 0),
    goalRecall: pct0(ALARM_GOAL.recall),
    goalPrecision: pct0(ALARM_GOAL.precision),
    smallest: num(RADII[0]),
    outsideSmallest: pct(outsideBumps(REPORT.mode, RADII[0])),
    outsideCount: String(outsideFlipped(REPORT.mode, RADII[0]).outside),
    outsideFlipped: String(outsideFlipped(REPORT.mode, RADII[0]).flipped),
    fresh: String(DATA_RECIPE.fresh),
  }
}

export function modelValues(get: (mode: "row" | "item", r: number) => Model | undefined): Record<string, string> {
  const at = (m: { mode: "row" | "item"; radius: number }) => {
    const x = get(m.mode, m.radius)
    return x ? scores(x) : null
  }
  const r = at(REPORT)
  const h = at(HONEST)
  const hr = at(QUOTED[2])
  const out: Record<string, string> = {}
  if (r) Object.assign(out, { reportTrain: pct(r.train), reportVal: pct(r.val), reportTest: pct(r.test), reportFresh: pct(r.fresh) })
  if (h) Object.assign(out, { honestVal: pct(h.val), honestTest: pct(h.test), honestFresh: pct(h.fresh) })
  if (hr) Object.assign(out, { itemAtReport: pct(hr.val), itemAtReportFresh: pct(hr.fresh) })
  return out
}

let plain: Record<string, string> | null = null

export function TvtNum({ k }: { k: string }) {
  const get = useModels(QUOTED)
  plain ??= plainValues()
  const v = plain[k] ?? modelValues(get)[k]
  return <span className="tabular">{v ?? "…"}</span>
}
