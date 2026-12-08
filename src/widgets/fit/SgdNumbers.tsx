import { f3, fLoss, fLr } from "./format"
import { BAR, BATCH_SIZES, DECAY_TO, EPOCHS, MIN_LOSS, RECORD, SPOTS, judge, rateValues, spread, train, trainFast, type Settings } from "./sgd"

/*
 * Numbers the lesson text quotes, rendered from the same data and engine as the experiments, so the prose cannot
 * drift from what the widgets show. <SgdNum k="ratio4" /> in the MDX. The sweep behind the Deeper's statements
 * (`sweep`) is exported for the tests, which run it over more of the slider than the page needs to.
 */

/** The prediction: the record with a batch of 3 instead of 1, everything else (rate 0.1 fixed, the order) as it was. */
export const PREDICT_BATCH = 3 as const

/** The quiz's runs: the record's batch and seed, a rate the full batch handles, and a smaller one the slider can show (0.05 itself it cannot: its neighbours are 0.0499 and 0.0501). */
export const QUIZ = { big: 0.2, small: 0.0499 } as const

/** How many random orders the Deeper's sweep tries for each setting. */
export const SWEEP_SEEDS = 20

/**
 * For each batch size and both schedules: over the slider's rates (the distinct values, every `every`-th one), the most of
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
  const batch3 = judge(train({ ...RECORD, batch: PREDICT_BATCH }))
  const big = judge(train({ ...RECORD, lr: QUIZ.big }))
  const small = judge(train({ ...RECORD, lr: QUIZ.small }))
  const bigDecay = judge(train({ ...RECORD, lr: QUIZ.big, decay: true }))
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
    // the prediction: the record with a batch of three
    batch3Min: fLoss(batch3.lastEpoch!.min),
    batch3Max: fLoss(batch3.lastEpoch!.max),
    batch3Steps: String(EPOCHS * (12 / PREDICT_BATCH)),
    // the rescue: the record with the decay switched on
    decayEnd: fLr(RECORD.lr * DECAY_TO),
    rescuedMin: fLoss(rescued.lastEpoch!.min),
    rescuedMax: fLoss(rescued.lastEpoch!.max),
    // the second quiz
    quizBig: fLr(QUIZ.big),
    quizSmall: fLr(QUIZ.small),
    quizBigMax: fLoss(big.lastEpoch?.max ?? Infinity),
    quizSmallMax: fLoss(small.lastEpoch?.max ?? Infinity),
    quizBigDecayMax: fLoss(bigDecay.lastEpoch!.max),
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

