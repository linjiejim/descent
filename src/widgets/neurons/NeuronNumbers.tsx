import { AND_B, AND_W, CORNERS, EXAMPLE_X, ONE, OR_B, SCALE, START2, TARGETS, XOR_BEST, fire, products, score, sigmoid, sigmoidWidth, threshold, weightedSum } from "./neuron"
import { f2, num, pair, short, term } from "./neuron-format"

/*
 * Numbers the neurons/neuron text quotes, computed from the same functions as the experiments and the film, so the
 * prose cannot drift from what the widgets show. <NeuronNum k="exZ" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const ex = fire(AND_W, AND_B, "sigmoid", EXAMPLE_X)
  const top = CORNERS[3]
  const zTop = weightedSum(AND_W, top, AND_B)
  const wScaled = AND_W.map((w) => w * SCALE)
  const zTopScaled = weightedSum(wScaled, top, AND_B * SCALE)
  cache = {
    // the worked example: 与 by one neuron, input (1, 0)
    andW: pair(AND_W),
    andW1: num(AND_W[0]),
    andW2: num(AND_W[1]),
    andB: num(AND_B),
    orB: num(OR_B),
    exX: pair(EXAMPLE_X),
    exWork: `${products(AND_W, EXAMPLE_X)
      .map((_, i) => `${term(EXAMPLE_X[i])} × ${term(AND_W[i])}`)
      .join(" + ")} + ${term(AND_B)} = ${num(ex.z)}`,
    exZ: num(ex.z),
    exSig: f2(ex.out),
    // the scaling quiz: the 与 neuron times SCALE, read at (1, 1)
    scale: num(SCALE),
    topX: pair(top),
    topZ: num(zTop),
    topSig: f2(sigmoid(zTop)),
    topZScaled: num(zTopScaled),
    topSigScaled: f2(sigmoid(zTopScaled)),
    scaledW: pair(wScaled),
    scaledB: num(AND_B * SCALE),
    // experiment one
    oneW: num(ONE.start.w),
    oneB: num(ONE.start.b),
    oneX0: short(threshold(ONE.start.w, ONE.start.b)!),
    oneWidth: f2(sigmoidWidth(ONE.start.w)!),
    sigWidthZ: f2(2 * Math.log(9)),
    // experiment two
    startScore: String(score(START2.w, START2.b, START2.target)),
    startTarget: TARGETS[START2.target].label,
    xorBest: String(XOR_BEST),
  }
  return cache
}

export type NeuronKey = keyof ReturnType<typeof values>

export function neuronValue(k: NeuronKey | string): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`NeuronNum: no number called ${k}`)
  return v
}

/** One number from this lesson's neuron, inline in the text. */
export function NeuronNum({ k }: { k: string }) {
  return <span className="tabular">{neuronValue(k)}</span>
}
