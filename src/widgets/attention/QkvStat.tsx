import { shifts } from "./qkv-task"
import { STATS, THREE, TRAINING, WIDE_STATS, WIDE_TRAINING } from "./qkv-weights"
import { percent } from "./AttentionBars"
import { fmt } from "./qkv-shared"

/*
 * The small model's numbers, for the lesson's prose: rendered from the generated weights module (and, for the
 * shifts, computed from the weights), so the text and the experiments can't drift apart.
 */

const KEY = shifts(THREE, THREE.Wk)
const VALUE = shifts(THREE, THREE.Wv)

const VALUES = {
  params: String(STATS.three.params),
  steps: String(TRAINING.steps),
  seed: String(TRAINING.seed),
  dModel: String(TRAINING.dModel),
  dk: String(TRAINING.dk),
  tests: String(STATS.three.unseen.n),
  unseenAccuracy: percent(STATS.three.unseen.accuracy),
  unseenWeight: fmt(STATS.three.unseen.weightOnTarget),
  pairsAccuracy: percent(STATS.three.heldOutPairs.accuracy),
  pairsWeight: fmt(STATS.three.heldOutPairs.weightOnTarget),
  tiedKvAccuracy: percent(STATS.tiedKv.unseen.accuracy),
  tiedQkvAccuracy: percent(STATS.tiedQkv.unseen.accuracy),
  wideDk: String(WIDE_TRAINING.dk),
  wideTiedKvAccuracy: percent(WIDE_STATS.tiedKv.unseen.accuracy),
  wideTiedQkvAccuracy: percent(WIDE_STATS.tiedQkv.unseen.accuracy),
  keyDigitShift: fmt(KEY.digit),
  keyNameShift: fmt(KEY.name),
  valueDigitShift: fmt(VALUE.digit),
  valueNameShift: fmt(VALUE.name),
} as const

export type QkvStatId = keyof typeof VALUES

/** One of the small model's numbers, inline. */
export function QkvStat({ id }: { id: QkvStatId }) {
  return <span className="tabular">{VALUES[id]}</span>
}

export const qkvStat = (id: QkvStatId) => VALUES[id]
