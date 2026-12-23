import n from "./train-gpt-numbers.json"
import { COMMON_CHARS, LOSS_WINDOW, MODEL, PROBE_SAMPLES, TOP_CHARS, TRAIN, VAL_BATCHES, loss2, pct } from "./train-gpt-core.ts"

/*
 * The numbers of the recorded run as the text quotes them, so the page and the record cannot drift apart:
 * <TgNum k="vocab" />. Keys are listed in TG.
 */
const stop = (step: number) => n.stops.find((s) => s.step === step)!
const last = n.stops[n.stops.length - 1]
const lowest = n.stops.reduce((a, b) => (b.val < a.val ? b : a))

/** The first stop at which a reading reaches nine tenths of what real lines read (real lines have every mark in place). */
export const FIRST = {
  common: n.stops.find((s) => s.common >= 0.9 * n.realCommon)!,
  mark: n.stops.find((s) => (s.comma + s.stop) / 2 >= 0.9)!,
  pair: n.stops.find((s) => s.pair >= 0.9 * n.realPair)!,
}

export const TG = {
  topChars: String(TOP_CHARS),
  commonChars: String(COMMON_CHARS),
  samples: String(PROBE_SAMPLES),
  markPositions: String(2 * PROBE_SAMPLES),
  lossWindow: String(LOSS_WINDOW),
  fixedBatches: String(VAL_BATCHES),
  fixedTrainAtLast: loss2(n.fixedTrainAtLast),
  couplets: String(n.couplets),
  trainCouplets: String(n.trainCouplets),
  heldCouplets: String(n.heldCouplets),
  chars: String(n.chars),
  vocab: String(n.vocab),
  params: String(n.params),
  chance: loss2(n.chance),
  val0: loss2(n.stops[0].val),
  commonStep: String(FIRST.common.step),
  commonThere: pct(FIRST.common.common),
  realCommon: pct(n.realCommon),
  markThere: pct((FIRST.mark.comma + FIRST.mark.stop) / 2),
  pairStep: String(FIRST.pair.step),
  pairThere: pct(FIRST.pair.pair),
  realPair: pct(n.realPair),
  ok300: pct(stop(300).ok),
  ok1200: pct(stop(1200).ok),
  ok3200: pct(last.ok),
  bestVal: loss2(lowest.val),
  bestStep: String(lowest.step),
  val3200: loss2(last.val),
  train3200: loss2(n.train[n.train.length - 1].loss),
  readTokens: `${((TRAIN.batchSize * MODEL.blockSize * last.step) / 1e4).toFixed(1)} 万`,
  lastStep: String(last.step),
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
