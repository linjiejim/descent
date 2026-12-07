/*
 * The second experiment of 「怎么算学会了」: finding the defective parts. 5% of the parts are defective; a logistic
 * regression on two readings gives each part a probability of being defective, and the part raises an alarm when
 * that probability reaches the threshold. Accuracy, precision and recall are counted on the validation parts (the
 * threshold is a setting chosen there). All live: the data from fixed seeds, the model trained by the engine.
 */
import { AdamW, Linear, bceWithLogits, noGrad, rng, tensor } from "@/engine"

export const ALARM_RECIPE = {
  /** parts in the training set and in the validation set */
  n: 2000,
  /** share of defective parts, exactly: round(n × rate) of each set */
  rate: 0.05,
  /** the defective parts' two readings are centred this far from the good parts' (both readings N(·, 1)) */
  gap: 2.2,
  trainSeed: 31,
  valSeed: 32,
  steps: 400,
  lr: 0.05,
} as const

export interface Part {
  x: [number, number]
  /** 1: defective */
  y: 0 | 1
}

function draw(seed: number): Part[] {
  const r = rng(seed)
  const { n, rate, gap } = ALARM_RECIPE
  const nBad = Math.round(n * rate)
  const m = gap / Math.SQRT2
  const parts: Part[] = Array.from({ length: n }, (_, i) => {
    const y = i < nBad ? 1 : 0
    const c = y ? m : 0
    return { x: [r.normal(c, 1), r.normal(c, 1)] as [number, number], y: y as 0 | 1 }
  })
  return r.shuffle(parts)
}

export const ALARM_TRAIN: Part[] = draw(ALARM_RECIPE.trainSeed)
export const ALARM_VAL: Part[] = draw(ALARM_RECIPE.valSeed)

export interface AlarmModel {
  w: [number, number]
  b: number
}

let model: AlarmModel | null = null
/** Logistic regression on the training parts: Linear(2, 1) + bceWithLogits + AdamW, full batch, from zero. */
export function alarmModel(): AlarmModel {
  if (model) return model
  const lin = new Linear(2, 1, rng(0))
  lin.W.data.fill(0)
  lin.b!.data.fill(0)
  const opt = new AdamW(lin.parameters(), { lr: ALARM_RECIPE.lr, weightDecay: 0 })
  const x = tensor(
    ALARM_TRAIN.flatMap((p) => p.x),
    [ALARM_TRAIN.length, 2],
  )
  const y = ALARM_TRAIN.map((p) => p.y)
  for (let s = 0; s < ALARM_RECIPE.steps; s++) {
    opt.zeroGrad()
    bceWithLogits(lin.forward(x), y).backward()
    opt.step()
  }
  model = { w: [lin.W.data[0], lin.W.data[1]], b: lin.b!.data[0] }
  return model
}

let probs: Float32Array | null = null
/** Each validation part's probability of being defective, through the engine's Linear. */
export function valProbs(): Float32Array {
  if (probs) return probs
  const m = alarmModel()
  const lin = new Linear(2, 1, rng(0))
  lin.W.data.set(m.w)
  lin.b!.data[0] = m.b
  const z = noGrad(
    () =>
      lin.forward(
        tensor(
          ALARM_VAL.flatMap((p) => p.x),
          [ALARM_VAL.length, 2],
        ),
      ).data,
  )
  probs = Float32Array.from(z, (v) => 1 / (1 + Math.exp(-v)))
  return probs
}

export interface Counts {
  /** defective, alarm raised */
  tp: number
  /** good, alarm raised: a good part wrongly flagged */
  fp: number
  /** defective, no alarm: a missed defect */
  fn: number
  tn: number
}

/** The confusion counts on the validation parts when an alarm is raised at probability ≥ threshold. */
export function countsAt(threshold: number): Counts {
  const p = valProbs()
  const c: Counts = { tp: 0, fp: 0, fn: 0, tn: 0 }
  ALARM_VAL.forEach((part, i) => {
    const alarm = p[i] >= threshold
    if (alarm && part.y) c.tp++
    else if (alarm) c.fp++
    else if (part.y) c.fn++
    else c.tn++
  })
  return c
}

export interface Rates {
  accuracy: number
  /** null when nothing raised an alarm (0 / 0) */
  precision: number | null
  recall: number
}

export function ratesOf(c: Counts): Rates {
  const n = c.tp + c.fp + c.fn + c.tn
  return { accuracy: (c.tp + c.tn) / n, precision: c.tp + c.fp ? c.tp / (c.tp + c.fp) : null, recall: c.tp / (c.tp + c.fn) }
}

/** 「全判合格」: never raise an alarm. */
export const ALL_GOOD: Counts = (() => {
  const bad = ALARM_VAL.filter((p) => p.y).length
  return { tp: 0, fp: 0, fn: bad, tn: ALARM_VAL.length - bad }
})()

/** The slider: thresholds from 0.02 to 0.9 in steps of 0.01; the experiment opens at 0.5. */
export const THRESHOLD = { min: 0.02, max: 0.9, step: 0.01, start: 0.5 } as const

/** The goal: catch at least 80% of the defective parts while at least 30% of the alarms are real. */
export const ALARM_GOAL = { recall: 0.8, precision: 0.3 } as const

export const meetsGoal = (r: Rates) => r.recall >= ALARM_GOAL.recall && r.precision !== null && r.precision >= ALARM_GOAL.precision

/** Every slider position that meets the goal (for the tests and the hint). */
export function goalWindow(): number[] {
  const out: number[] = []
  for (let k = Math.round(THRESHOLD.min * 100); k <= Math.round(THRESHOLD.max * 100); k++) {
    const t = k / 100
    if (meetsGoal(ratesOf(countsAt(t)))) out.push(t)
  }
  return out
}
