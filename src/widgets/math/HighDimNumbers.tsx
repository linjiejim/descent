import { groups } from "./DistanceLab"
import { COS_MARK, DIRECTIONS, PAIRS, POINTS, almostSquareCount, angleOf, angleSample, angleShare, cosAbove, distanceSample, f1, f2, f3, pct, typicalCos } from "./highdim"

/*
 * Numbers the math/high-dimensions text quotes, computed from the same functions and seeds as the experiments and the
 * film, so the prose cannot drift from what the widgets show. <HdNum k="ratio1000" /> in the MDX.
 */

/** The dimension 小测 1 asks about, and the cosine it gives. */
export const QUIZ_DIM = 768
export const QUIZ_COS = 0.15
/** The example of the almost-square count in the <Deeper>. */
export const PACK = { d: 1000, eps: 0.2 }

/** Second-nearest ÷ nearest at 1000 dimensions, the default batch. */
function second1000() {
  const d = Array.from(distanceSample(1000, "random").dist).sort((a, b) => a - b)
  return d[1] / d[0]
}

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const clu = groups(distanceSample(1000, "clusters"))
  const s1000 = angleSample(1000)
  cache = {
    dirs: String(DIRECTIONS),
    pairs: String(PAIRS),
    mark: String(COS_MARK),
    // the guess before the first experiment
    above2: pct(cosAbove(2, COS_MARK)),
    typ300: f3(typicalCos(300)),
    above300: pct(cosAbove(300, COS_MARK)),
    above300Sample: String(angleSample(300).above),
    expect300: f1(PAIRS * cosAbove(300, COS_MARK)),
    band2: pct(angleShare(2, 80, 100)),
    band100: pct(angleShare(100, 80, 100)),
    // the biggest pair at 1000 dimensions, against the typical size
    max1000: f3(s1000.maxAbs),
    typ1000: f3(typicalCos(1000)),
    maxTimes1000: String(Math.round(s1000.maxAbs / typicalCos(1000))),
    // 小测 1
    quizDim: String(QUIZ_DIM),
    quizAngle: `${Math.round(angleOf(QUIZ_COS))}°`,
    typQuiz: f3(typicalCos(QUIZ_DIM)),
    timesQuiz: f1(QUIZ_COS / typicalCos(QUIZ_DIM)),
    aboveQuiz: pct(cosAbove(QUIZ_DIM, QUIZ_COS)),
    // the second experiment
    points: String(POINTS),
    ratio2: f1(distanceSample(2, "random").ratio),
    ratio1000: f1(distanceSample(1000, "random").ratio),
    second1000: f2(second1000()),
    cluSame1000: pct(clu.sameMax),
    cluOther1000: pct(clu.otherMin),
    // room for almost-square directions
    packD: String(PACK.d),
    packEps: String(PACK.eps),
    pack: String(almostSquareCount(PACK.d, PACK.eps)),
    packTimes: String(Math.floor(almostSquareCount(PACK.d, PACK.eps) / PACK.d)),
  }
  return cache
}

export type HdKey = keyof ReturnType<typeof values>

export function hdValue(k: HdKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`HdNum: no number called ${k}`)
  return v
}

/** One number from this lesson's experiments, inline in the text. */
export function HdNum({ k }: { k: HdKey }) {
  return <span className="tabular">{hdValue(k)}</span>
}
