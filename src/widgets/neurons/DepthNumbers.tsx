import { formatCount, percent } from "@/lab"
import { DATA, GOALS, TRAIN, maxPiecesOneLayer, montufarPieces, paramCount } from "./depth"
import { SWEEP_RESULTS, SWEEP_SEEDS } from "./depth-sweeps"
import { foldPieces, widePieces } from "./fold"

/*
 * Numbers the neurons/depth text and film quote, from the same code as the experiments: the seed sweeps
 * (depth-sweeps.ts, retrained and checked by depth.test.tsx), the counting formulas, the folding construction.
 * <DepthNum k="ringThreeOk" /> in the MDX.
 */

const sweep = (key: string) => {
  const r = SWEEP_RESULTS[key]
  if (!r) throw new Error(`no sweep ${key}`)
  const allRight = r.mistakes.filter((m) => m === 0).length
  const best = Math.min(...r.mistakes)
  /** every point put in one class */
  const stuck = r.ones.filter((n) => n === 0 || n === DATA.n).length
  const meanPieces = r.pieces.reduce((a, b) => a + b, 0) / r.pieces.length
  return { allRight, best, stuck, meanPieces }
}

/** The numbers, as numbers. Exported for the tests and the film. */
export function depthNumbers() {
  const ring2 = sweep("circles:1x2")
  const ring3 = sweep("circles:1x3")
  const sp1 = sweep("spirals:1x16")
  const sp2 = sweep("spirals:2x8")
  const sp4 = sweep("spirals:4x4")
  return {
    n: DATA.n,
    steps: TRAIN.steps,
    lr: TRAIN.lr,
    seeds: SWEEP_SEEDS,
    ringMaxWidth: GOALS.ring.maxWidth,
    spiralMax: GOALS.spiral.maxNeurons,
    /** circles, one layer of 2: fewest points wrong over the starts, and that accuracy */
    ringTwoBestWrong: ring2.best,
    ringTwoBestAcc: 1 - ring2.best / DATA.n,
    /** circles, one layer of 3: starts that got every point right */
    ringThreeOk: ring3.allRight,
    /** spirals, 16 neurons three ways: starts with every point right, starts stuck on one class, mean pieces */
    spOneOk: sp1.allRight,
    spTwoOk: sp2.allRight,
    spFourOk: sp4.allRight,
    spFourStuck: sp4.stuck,
    spFourBestWrong: sp4.best,
    /** adjustable parameters of the three 16-neuron networks */
    paramOne: paramCount(16, 1),
    paramTwo: paramCount(8, 2),
    paramFour: paramCount(4, 4),
    spOnePieces: Math.round(sp1.meanPieces),
    spTwoPieces: Math.round(sp2.meanPieces),
    spFourPieces: Math.round(sp4.meanPieces),
    /** counting */
    oneLayer6: maxPiecesOneLayer(6),
    oneLayer10: maxPiecesOneLayer(10),
    oneLayer32: maxPiecesOneLayer(32),
    deep4x8: montufarPieces([8, 8, 8, 8]),
    /** folding a line: k layers of 2 against one layer of 2k */
    fold4: foldPieces(4),
    wide4: widePieces(4),
    fold6: foldPieces(6),
    wide6: widePieces(6),
  }
}

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const v = depthNumbers()
  cache = {
    n: String(v.n),
    steps: String(v.steps),
    seeds: String(v.seeds),
    ringMaxWidth: String(v.ringMaxWidth),
    spiralMax: String(v.spiralMax),
    ringTwoBestWrong: String(v.ringTwoBestWrong),
    ringTwoBestAcc: percent(v.ringTwoBestAcc, 1),
    ringThreeOk: String(v.ringThreeOk),
    spOneOk: String(v.spOneOk),
    spTwoOk: String(v.spTwoOk),
    spFourOk: String(v.spFourOk),
    spFourStuck: String(v.spFourStuck),
    spFourBestWrong: String(v.spFourBestWrong),
    paramOne: String(v.paramOne),
    paramTwo: String(v.paramTwo),
    paramFour: String(v.paramFour),
    spOnePieces: String(v.spOnePieces),
    spTwoPieces: String(v.spTwoPieces),
    spFourPieces: String(v.spFourPieces),
    oneLayer6: String(v.oneLayer6),
    oneLayer10: String(v.oneLayer10),
    oneLayer32: String(v.oneLayer32),
    deep4x8: formatCount(v.deep4x8),
    deep4x8Exact: String(v.deep4x8),
    fold4: String(v.fold4),
    wide4: String(v.wide4),
    fold6: String(v.fold6),
    wide6: String(v.wide6),
  }
  return cache
}

export function depthValue(k: string): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`DepthNum: no number "${k}"`)
  return v
}

export function DepthNum({ k }: { k: string }) {
  return <span className="tabular">{depthValue(k)}</span>
}
