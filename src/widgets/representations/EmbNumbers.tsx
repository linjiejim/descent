import { EMBED_NUMBERS as N } from "./numbers"
import { f2 } from "./format"

/*
 * Numbers the representations/embeddings text quotes, read from numbers.ts (which the training script writes back
 * from the stored vectors), so the prose cannot drift from what the experiments show. <EmbNum k="right" /> in the MDX.
 */

const wan = (v: number) => `${Math.round(v / 1e4)} 万`
const chars = (list: readonly (readonly [string, number])[], k: number) => list.slice(0, k).map(([c]) => c).join("")

function values() {
  const sp = N.questionAnswers["东西南北"]
  return {
    poems: String(N.poems),
    lines: String(N.lines),
    chars: wan(N.chars),
    vocab: String(N.vocab),
    pairs: wan(N.pairs),
    steps: String(N.steps),
    dim: String(N.dim),
    window: String(N.window),
    numbers: wan(N.numbers),
    firstLoss: f2(N.firstLoss),
    lastLoss: f2(N.lastLoss),
    questions: String(N.questions),
    right: String(N.right),
    rightPct: `${Math.round((N.right / N.questions) * 100)}%`,
    rightRange: `${N.rightRange[0]} 到 ${N.rightRange[1]}`,
    nearest: String(N.nearestOfThird),
    nearestRange: `${N.nearestRange[0]} 到 ${N.nearestRange[1]}`,
    both: String(N.bothRight),
    medianRank: String(N.medianRank),
    // 东西 : 南北
    eastWestRank: String(sp.rank),
    eastWestTop: chars(sp.top, 3),
    eastWestFirst: sp.top[0][0],
    offsetMean: N.offsetCosMean.toFixed(4),
    randomMean: N.randomOffsets.mean.toFixed(4),
    randomSd: N.randomOffsets.sd.toFixed(4),
    keepBing: String(N.keepingInputs["丙"]),
    keepYi: String(N.keepingInputs["乙"]),
    placeRight: String(N.byGroup["方位：相对"].right),
    placeN: String(N.byGroup["方位：相对"].n),
    adjRight: String(N.byGroup["反义：形容"].right),
    adjN: String(N.byGroup["反义：形容"].n),
    eastWest: String(N.contexts["东"][0][1]),
    // neighbours
    eastNear: N.neighbours["东"].after[0][0],
    eastNearCos: f2(N.neighbours["东"].after[0][1]),
    springAfter: chars(N.neighbours["春"].after, 5),
    springBefore: chars(N.neighbours["春"].before, 5),
    springBeforeCos: f2(N.neighbours["春"].before[0][1]),
    springAfterCos: f2(N.neighbours["春"].after[0][1]),
    wineAfter: chars(N.neighbours["酒"].after, 5),
    mountainAfter: chars(N.neighbours["山"].after, 5),
    threeAfter: chars(N.neighbours["三"].after, 5),
    springAutumnAfter: f2(N.pairCos.after["春秋"]),
    springAutumnBefore: f2(N.pairCos.before["春秋"]),
  }
}

let cache: ReturnType<typeof values> | null = null
export type EmbKey = keyof ReturnType<typeof values>

export function embValue(k: EmbKey): string {
  cache ??= values()
  const v = cache[k]
  if (v === undefined) throw new Error(`EmbNum: no number called ${k}`)
  return v
}

/** One number from this lesson's training run, inline in the text. */
export function EmbNum({ k }: { k: EmbKey }) {
  return <span className="tabular">{embValue(k)}</span>
}
