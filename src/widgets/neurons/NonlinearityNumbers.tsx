import { shapes } from "./LinearStackLab"
import { RING, RING_RESULTS, RING_TRAIN, STACK, TOY, TOY_KINK, TOY_MERGED, f2, f3, stackView } from "./nonlinearity"

/*
 * Numbers the neurons/nonlinearity text quotes, from the same functions and records as the experiments and the film,
 * so the prose cannot drift from what the widgets show. <NlNum k="linLoss" /> in the MDX. The ring's trained results
 * come from RING_RESULTS (nonlinearity.test.tsx trains every run again and checks them).
 */

let cache: Record<string, string> | null = null

const times = (w: number, b: number) => `乘 ${f2(w).replace(/\.00$/, "")} ${b < 0 ? "减" : "加"} ${f2(Math.abs(b)).replace(/\.00$/, "")}`

export function nlValues(): Record<string, string> {
  if (cache) return cache
  const start = stackView(STACK.seeds[0], STACK.layers.start, "none")
  cache = {
    // the film's one-number example
    toy1: times(TOY[0].W[0][0], TOY[0].b[0]),
    toy2: times(TOY[1].W[0][0], TOY[1].b[0]),
    toyMerged: times(TOY_MERGED.W[0][0], TOY_MERGED.b[0]),
    toyKink: fNum(TOY_KINK),
    // the first experiment, as it opens
    stackLayers: String(STACK.layers.start),
    stackShapes: shapes(STACK.layers.start),
    stackA: f2(start.a),
    stackC: f2(start.c),
    // the second experiment
    n: String(RING.n),
    half: String(RING.n / 2),
    width: String(RING_TRAIN.width),
    steps: String(RING_TRAIN.steps),
    linLoss: f3(RING_RESULTS.none.loss),
    linRight: String(RING_RESULTS.none.right),
    linFlat: String(RING_RESULTS.none.flatFrom),
    reluFirst: String(RING_RESULTS.relu.first),
    tanhFirst: String(RING_RESULTS.tanh.first),
  }
  return cache
}

/** A number as the page writes it: "−0.5", "2". */
function fNum(v: number): string {
  return String(v).replace("-", "−")
}

/** The value the text shows for a key (the tests read it). */
export function nlValue(k: string): string {
  const v = nlValues()[k]
  if (v === undefined) throw new Error(`NlNum: no number "${k}"`)
  return v
}

export function NlNum({ k }: { k: string }) {
  return <span className="tabular">{nlValue(k)}</span>
}
