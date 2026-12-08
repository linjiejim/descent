import { fixed } from "@/lab"
import { COUNTS, PIXELS, POOLED, SIZE, comma, denseWeights, receptiveField, sharedWeights, unsharedWeights } from "./cnn"
import { DEFAULT_KERNEL, DEFAULT_DIGIT, choice } from "./kernels"
import { NET, digitOf } from "./data"
import { MAX_SHIFT, pooledMismatch, shiftReport } from "./shifting"

/*
 * Numbers the representations/cnn text quotes, computed from the same functions as the experiments and the film, so
 * the prose cannot drift from what the widgets show. <CnnNum k="dense" /> in the MDX.
 */

/** A 100 × 100 picture, for the quiz. */
const BIG = 100 * 100

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const img = digitOf(DEFAULT_DIGIT).img
  const kernel = choice(DEFAULT_KERNEL)!.weights
  const one = shiftReport(img, kernel, 1, 0)
  const two = shiftReport(img, kernel, 2, 0)
  cache = {
    side: String(SIZE),
    pixels: comma(PIXELS),
    pooledSide: String(POOLED),
    dense: comma(COUNTS.dense),
    unshared: comma(COUNTS.unshared),
    shared: String(COUNTS.shared),
    // the quiz: a 100 × 100 picture
    bigShared: String(sharedWeights()),
    bigUnshared: comma(unsharedWeights(BIG)),
    bigDense: comma(denseWeights(BIG, BIG)),
    // stacking 3 × 3 layers
    rf2: String(receptiveField(2)),
    rf3: String(receptiveField(3)),
    // the learned kernels' network
    netParams: comma(NET.params),
    netConv: String(NET.convParams),
    netAcc: `${(NET.testAccuracy * 100).toFixed(2)}%`,
    netTrain: comma(NET.trainImages),
    netTest: comma(NET.testImages),
    netEpochs: String(NET.epochs),
    maxShift: String(MAX_SHIFT),
    // the 7, the 「竖的边」 kernel, moved right
    oneChanged: String(one.changedPixels),
    maxResp: fixed(one.bestBase.value, 2),
    oneMismatch: fixed(pooledMismatch(one), 3),
    twoGap: fixed(two.pooledGap ?? NaN, 3),
    mapGap: fixed(Math.max(one.mapGap, two.mapGap), 3),
  }
  return cache
}

export type CnnKey = keyof ReturnType<typeof values>

export function cnnValue(k: CnnKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`CnnNum: no number called ${k}`)
  return v
}

/** One number from this lesson's functions, inline in the text. */
export function CnnNum({ k }: { k: CnnKey }) {
  return <span className="tabular">{cnnValue(k)}</span>
}
