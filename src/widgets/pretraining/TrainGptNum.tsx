import n from "./train-gpt-numbers.json"
import { loss2, pct } from "./train-gpt-core.ts"

/*
 * The numbers of the recorded run as the text quotes them, so the page and the record cannot drift apart:
 * <TgNum k="vocab" />. Keys are listed in TG.
 */
const stop = (step: number) => n.stops.find((s) => s.step === step)!
const mark = (step: number) => (stop(step).comma + stop(step).stop) / 2
const last = n.stops[n.stops.length - 1]
const lowest = n.stops.reduce((a, b) => (b.val < a.val ? b : a))

export const TG = {
  couplets: String(n.couplets),
  trainCouplets: String(n.trainCouplets),
  heldCouplets: String(n.heldCouplets),
  chars: String(n.chars),
  vocab: String(n.vocab),
  params: String(n.params),
  chance: loss2(n.chance),
  val0: loss2(n.stops[0].val),
  common25: pct(stop(25).common),
  realCommon: pct(n.realCommon),
  mark25: pct(mark(25)),
  mark200: pct(mark(200)),
  ok300: pct(stop(300).ok),
  ok1200: pct(stop(1200).ok),
  ok3200: pct(last.ok),
  pair400: pct(stop(400).pair),
  pair1600: pct(stop(1600).pair),
  pair3200: pct(last.pair),
  realPair: pct(n.realPair),
  bestVal: loss2(lowest.val),
  bestStep: String(lowest.step),
  val3200: loss2(last.val),
  train3200: loss2(n.train[n.train.length - 1].loss),
  longSteps: String(n.long.steps),
  longVal: loss2(n.long.valLoss),
  longTrain: loss2(n.long.trainLoss),
  longWhole: String(n.long.copies.whole),
  longSamples: String(n.long.copies.samples),
  longGood: String(n.long.copies.good),
  longHalf: `${((100 * n.long.copies.halfCopied) / n.long.copies.halves).toFixed(1)}%`,
  heldHalf: `${((100 * n.long.held.halfCopied) / n.long.held.halves).toFixed(1)}%`,
}

export function TgNum({ k }: { k: keyof typeof TG }) {
  return <span className="tabular">{TG[k]}</span>
}
