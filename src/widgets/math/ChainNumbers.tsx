import { LONG, NUDGE, PREDICT_TO, QUIZ_CHAIN, START, chainSlope, directional, fixedN, gradient, layers, nudge, num, partials, shownQuotient, valueAt } from "./chain"

/*
 * Numbers the math/chain-rule text quotes, computed from the same functions as the experiments and the film, so the
 * prose cannot drift from what the widgets show. <ChainNum k="d甲" /> in the MDX.
 */

let cache: Record<string, string> | null = null

/** The direction from the start straight at the bottom (0, 0), in degrees. */
export const TO_BOTTOM_DEG = (Math.atan2(-START.乙, -START.甲) * 180) / Math.PI + 360

function values(): Record<string, string> {
  if (cache) return cache
  const { 甲, 乙 } = START
  const L = layers(甲, 乙)
  const P = partials(甲, 乙)
  const g = gradient(甲, 乙)
  const N = nudge(甲, 乙, NUDGE)
  const L2 = layers(PREDICT_TO.甲, PREDICT_TO.乙)
  const N2 = nudge(PREDICT_TO.甲, PREDICT_TO.乙, NUDGE)
  const P2 = partials(PREDICT_TO.甲, PREDICT_TO.乙)
  // the classic slip: the root's slope taken at the knob's own value instead of at the q it receives
  const wrongRoot = 1 / (2 * Math.sqrt(甲))
  cache = {
    start: `(${num(甲)}, ${num(乙)})`,
    ja: num(甲),
    yi: num(乙),
    q: num(L.q),
    f: num(L.f),
    k甲: num(P.平方甲),
    k乙: num(P.平方乙),
    kS: num(P.加s),
    kT: num(P.加t),
    kRoot: num(P.开根号),
    d甲: num(P.d甲),
    d乙: num(P.d乙),
    grad: `(${num(P.d甲)}, ${num(P.d乙)})`,
    gradLen: num(g.len),
    gradDeg: `${Math.round(g.deg ?? 0)}°`,
    steepDown: num(-g.len),
    toBottom: num(directional(甲, 乙, TO_BOTTOM_DEG)),
    // the guess before the step-through
    yi2: num(PREDICT_TO.乙),
    q2: num(L2.q),
    kRoot2: num(P2.开根号),
    d甲2: num(P2.d甲),
    // the slip
    wrongRoot: num(wrongRoot),
    wrongD甲: num(P.平方甲 * P.加s * wrongRoot),
    // the long chains
    longN: String(LONG.n),
    quizN: String(QUIZ_CHAIN.n),
    quizK: num(QUIZ_CHAIN.k),
    quizProduct: fixedN(chainSlope(QUIZ_CHAIN.k, QUIZ_CHAIN.n), 6),
    quizDenominator: String(Math.round(1 / chainSlope(QUIZ_CHAIN.k, QUIZ_CHAIN.n))),
    // the nudge
    nudge: String(NUDGE),
    量甲: shownQuotient(N.f甲, N.f0),
    量乙: shownQuotient(N.f乙, N.f0),
    量甲2: shownQuotient(N2.f甲, N2.f0),
    // turning 甲 from 1 to 2 (乙 stays): what the tangent predicts against what happens
    farTo: num(甲 + 1),
    farLinear: num(P.d甲 * 1),
    farActual: num(valueAt(甲 + 1, 乙) - L.f),
    farF: `√${num(layers(甲 + 1, 乙).q)}`,
  }
  return cache
}

export type ChainKey = keyof ReturnType<typeof values>

export function chainValue(k: ChainKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`ChainNum: no number called ${k}`)
  return v
}

/** One number from this lesson's function, inline in the text. */
export function ChainNum({ k }: { k: ChainKey }) {
  return <span className="tabular">{chainValue(k)}</span>
}
