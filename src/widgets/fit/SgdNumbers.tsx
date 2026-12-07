import { LANDSCAPE, advance, startRun, stepsToReach } from "./descent"
import { f3, fLoss, fLr } from "./format"
import { BAR, BATCH_SIZES, DECAY_TO, EPOCHS, MIN_LOSS, RECORD, SPOTS, START, judge, rateValues, spread, train, trainFast, type Settings } from "./sgd"

/*
 * Numbers the lesson text quotes, rendered from the same data and engine as the experiments, so the prose cannot
 * drift from what the widgets show. <SgdNum k="ratio4" /> in the MDX. The sweep behind the Deeper's statements
 * (`sweep`) is exported for the tests, which run it over more of the slider than the page needs to.
 */

/** Full batch at the best fixed rate of 梯度下降, for the prediction: as close as the slider gets to 2/(λmin + λmax). */
export const FULL_LR = Number(LANDSCAPE.bestLr.toPrecision(3))

/** The quiz's two runs: the record's batch and seed, a rate the full batch handles, and a smaller one. */
export const QUIZ = { big: 0.2, small: 0.05 } as const

/** How many random orders the Deeper's sweep tries for each setting. */
export const SWEEP_SEEDS = 20

/**
 * For each batch size and both schedules: over the slider's rates (every `every`-th position), the most of
 * `seeds` random orders any one rate gets through the goal, and the rates that get through all of them.
 * Runs in double precision (trainFast); the tests check it against the engine.
 */
export function sweep(seeds = SWEEP_SEEDS, every = 8) {
  const rates = rateValues().filter((_, i) => i % every === 0)
  const out: Record<"fixed" | "decay", Record<number, { best: number; all: number[] }>> = { fixed: {}, decay: {} }
  for (const decay of [false, true]) {
    for (const batch of BATCH_SIZES) {
      let best = 0
      const all: number[] = []
      for (const lr of rates) {
        let n = 0
        for (let seed = 1; seed <= seeds; seed++) if (passesFast({ batch, lr, decay, seed })) n++
        best = Math.max(best, n)
        if (n === seeds) all.push(lr)
      }
      out[decay ? "decay" : "fixed"][batch] = { best, all }
    }
  }
  return out
}

export function passesFast(s: Settings): boolean {
  const r = trainFast(s)
  if (r.diverged) return false
  const spe = 12 / s.batch
  return Math.max(...r.losses.slice(-spe)) < BAR
}

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const A = SPOTS.A
  const one = spread(A.w, A.b, 1)
  const four = spread(A.w, A.b, 4)
  const record = judge(train(RECORD))
  const rescued = judge(train({ ...RECORD, decay: true }))
  const full = advance(startRun(START.w, START.b), FULL_LR, EPOCHS).points[EPOCHS]
  const big = judge(train({ ...RECORD, lr: QUIZ.big }))
  const small = judge(train({ ...RECORD, lr: QUIZ.small }))
  const fullBig = advance(startRun(START.w, START.b), QUIZ.big, EPOCHS).points[EPOCHS]
  cache = {
    n: "12",
    epochs: String(EPOCHS),
    bar: fLoss(BAR),
    minLoss: fLoss(MIN_LOSS),
    // the first experiment, at A
    uphillA: String(one.batches.length - (one.downhill ?? 0)),
    rmsA1: f3(one.rms),
    rmsA4: f3(four.rms),
    ratio4: (four.rms / one.rms).toFixed(3),
    fullGradA: f3(Math.hypot(one.full.gw, one.full.gb)),
    // the record
    recordLr: fLr(RECORD.lr),
    recordMin: fLoss(record.lastEpoch!.min),
    recordMax: fLoss(record.lastEpoch!.max),
    recordFinal: fLoss(record.final.loss),
    // the prediction: full batch at the best fixed rate
    fullLr: fLr(FULL_LR),
    fullFinal: fLoss(full.loss),
    fullSteps: String(stepsToReach(START.w, START.b, FULL_LR, BAR, 1000)),
    // the rescue: the record with the decay switched on
    decayEnd: fLr(RECORD.lr * DECAY_TO),
    rescuedMin: fLoss(rescued.lastEpoch!.min),
    rescuedMax: fLoss(rescued.lastEpoch!.max),
    // the second quiz
    quizBig: fLr(QUIZ.big),
    quizSmall: fLr(QUIZ.small),
    quizBigMax: fLoss(big.lastEpoch?.max ?? Infinity),
    quizSmallMax: fLoss(small.lastEpoch?.max ?? Infinity),
    quizFullBig: fLoss(fullBig.loss),
    decayPct: `${Math.round(DECAY_TO * 100)}%`,
    sweepSeeds: String(SWEEP_SEEDS),
  }
  return cache
}

export type SgdKey = keyof ReturnType<typeof values>

export function sgdValue(k: SgdKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`SgdNum: no number called ${k}`)
  return v
}

/** One number from this lesson's data, inline in the text. */
export function SgdNum({ k }: { k: SgdKey }) {
  return <span className="tabular">{sgdValue(k)}</span>
}

