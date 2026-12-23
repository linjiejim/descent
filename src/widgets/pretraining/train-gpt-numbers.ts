/*
 * The numbers of the recorded runs that the text, the film and the tests quote, reduced to a few hundred bytes so the
 * lesson does not load the whole record to show one of them. train-gpt-numbers.json is written by
 * scripts/data/pretraining/train-gpt-numbers.ts; a test recomputes it from the files.
 */
import { corpusStats, measure, trainLossSeries } from "./train-gpt-core.ts"
import type { LongFile, RunFile } from "./train-gpt-store.ts"

export interface SeedRow {
  seed: number
  step: number
  ok: number
  pair: number
  common: number
  comma: number
  stop: number
  valLoss: number
  passes: boolean
}

const r4 = (x: number) => Math.round(x * 1e4) / 1e4

export function numbersFrom(text: string, run: RunFile, long: LongFile, seeds: SeedRow[]) {
  const stats = corpusStats(text)
  const lastStep = run.probes[run.probes.length - 1].step
  const fixed = long.curve.find((point) => point.step === lastStep)
  if (!fixed) throw new Error(`Missing fixed-batch loss at step ${lastStep}`)
  const real = measure(stats, stats.heldLines)
  return {
    params: run.params,
    vocab: run.vocab,
    couplets: stats.lines.length,
    trainCouplets: stats.trainLines.length,
    heldCouplets: stats.heldLines.length,
    chars: Array.from(text).length,
    chance: r4(Math.log(run.vocab)),
    // what the model wrote from 「春」 before training and at the last stop, as it came out
    first: run.probes[0].writes[0],
    after: run.probes[run.probes.length - 1].writes[0],
    // a training couplet: the film shows it, so it must not be one the blind test can deal
    example: stats.trainLines[0],
    realPair: r4(real.pair),
    realCommon: r4(real.common),
    stops: run.probes.map((p) => ({ step: p.step, val: r4(p.valLoss), ok: p.ok, common: r4(p.common), comma: p.comma, stop: p.stop, pair: r4(p.pair) })),
    train: trainLossSeries(run.losses).map(({ step, loss }) => ({ step, loss: r4(loss) })),
    fixedTrainAtLast: r4(fixed.train),
    long: { steps: long.steps, trainLoss: r4(long.trainLoss), valLoss: r4(long.valLoss), copies: long.copies, copies800: long.copies800, held: long.held },
    seeds: seeds.map((s) => ({ seed: s.seed, step: s.step, ok: s.ok, common: s.common, mark: r4((s.comma + s.stop) / 2), pair: s.pair, valLoss: r4(s.valLoss), passes: s.passes })),
  }
}

export type Numbers = ReturnType<typeof numbersFrom>
