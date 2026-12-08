import { N } from "./descent"
import { f3 } from "./format"
import { CURVE_GAP, FAR_X, LEARN, LEARNED, PROBE_NEIGHBOURS, PROBE_X, START, X_SPAN, predict, sameLineOtherData } from "./model"

/*
 * Numbers the 「模型就是带旋钮的函数」 text quotes, rendered from the same data and runs as its experiments, so the
 * prose cannot drift from what the widgets show. <ModelNum k="learnedW" /> in the MDX.
 */

/** A short number as typed, with a real minus sign: −1, 3.5. */
const plain = (v: number) => String(v).replace("-", "−")
/** Two decimals, rounded down: for 「至少」. */
const floor2 = (v: number) => (Math.floor(v * 100) / 100).toFixed(2)

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  cache = {
    n: String(N),
    startW: plain(START.w),
    startB: plain(START.b),
    startPred: f3(predict(START, PROBE_X)),
    lr: plain(LEARN.lr),
    steps: String(LEARN.steps),
    learnedW: f3(LEARNED.main.w),
    learnedB: f3(LEARNED.main.b),
    probeX: String(PROBE_X),
    probePred: f3(predict(LEARNED.main, PROBE_X)),
    below: PROBE_NEIGHBOURS.below.toFixed(2),
    above: PROBE_NEIGHBOURS.above.toFixed(2),
    downW: f3(LEARNED.down.w),
    downB: f3(LEARNED.down.b),
    curveGap: floor2(CURVE_GAP.gap),
    farX: String(FAR_X),
    farPred: f3(predict(LEARNED.main, FAR_X)),
    xMin: X_SPAN.min.toFixed(2),
    xMax: X_SPAN.max.toFixed(2),
    sameMoved: f3(sameLineOtherData().moved),
  }
  return cache
}

export type ModelKey = keyof ReturnType<typeof values>

export function modelValue(k: ModelKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`ModelNum: no number called ${k}`)
  return v
}

/** One number from this lesson's data, inline in the text. */
export function ModelNum({ k }: { k: ModelKey }) {
  return <span className="tabular">{modelValue(k)}</span>
}
