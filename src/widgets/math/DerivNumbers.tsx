import { f3, fChange, fx } from "./derivFormat"
import { DOWNHILL_START, FLATS, HILLS, QUIZ_WALK, SQUARE, downhillMove, leftSlope, rightSlope, walkDownhill } from "./derivatives"

/*
 * Numbers the math/derivatives text quotes, computed from the same curves as the experiments and the film, so the
 * prose cannot drift from what the widgets show. <DerivNum k="r001" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const p = downhillMove(HILLS, DOWNHILL_START.x, DOWNHILL_START.dist)
  const valleys = FLATS.filter((q) => q.kind === "valley")
  const hill = FLATS.find((q) => q.kind === "hill")!
  const lowest = FLATS.find((q) => q.lowest)!
  const local = valleys.find((q) => !q.lowest)!
  const end = (from: number) => walkDownhill(HILLS, from, QUIZ_WALK.rate, QUIZ_WALK.steps).at(-1)!
  cache = {
    // the first experiment, as it opens and as h shrinks (y = x², standing at 1)
    r1: f3(rightSlope(SQUARE.f, 1, 1)),
    l1: f3(leftSlope(SQUARE.f, 1, 1)),
    r01: f3(rightSlope(SQUARE.f, 1, 0.1)),
    l01: f3(leftSlope(SQUARE.f, 1, 0.1)),
    r001: f3(rightSlope(SQUARE.f, 1, 0.01)),
    l001: f3(leftSlope(SQUARE.f, 1, 0.01)),
    d1: f3(SQUARE.d(1)!),
    // quiz 1: at 1 and at 2 on y = x²
    sq1: fx(SQUARE.f(1)),
    sq2: fx(SQUARE.f(2)),
    d2: f3(SQUARE.d(2)!),
    // the prediction before the second experiment, and the experiment as it opens
    pX: fx(DOWNHILL_START.x),
    pSlope: f3(p.slope),
    pDist: fx(DOWNHILL_START.dist),
    pTo: fx(p.to),
    pEst: f3(Math.abs(p.estimate)),
    pAct: f3(Math.abs(p.actual)),
    pActWords: fChange(p.actual),
    // the flat points
    lowX: fx(lowest.x),
    hillX: fx(hill.x),
    localX: fx(local.x),
    // quiz 3: small steps downhill from just left of the hilltop, and from just right of it
    walkFrom: fx(QUIZ_WALK.from),
    walkEnd: fx(Math.round(end(QUIZ_WALK.from) * 1e6) / 1e6),
    walkFrom2: fx(QUIZ_WALK.other),
    walkEnd2: fx(Math.round(end(QUIZ_WALK.other) * 1e6) / 1e6),
    walkSlope: f3(HILLS.d(QUIZ_WALK.from)!),
  }
  return cache
}

export type DerivKey = keyof ReturnType<typeof values>

export function derivValue(k: DerivKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`DerivNum: no number called ${k}`)
  return v
}

/** One number from this lesson's curves, inline in the text. */
export function DerivNum({ k }: { k: DerivKey }) {
  return <span className="tabular">{derivValue(k)}</span>
}
