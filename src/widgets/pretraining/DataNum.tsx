/** The numbers the text of pretraining/data quotes, all from the recorded runs. */
import { DATA, over, pct, runOf, two } from "./data-core"

const r = (dedup: boolean, filter: boolean, decon: boolean) => runOf({ dedup, filter, decon })
const none = r(false, false, false)

export const DATA_NUMBERS = {
  clean: String(DATA.clean),
  dup: String(none.counts.dup),
  junk: String(none.counts.junk),
  exam: String(DATA.exam),
  held: String(DATA.held),
  examTimes: String(DATA.examTimes),
  heldNone: two(over(none, "held").mean),
  heldDedup: two(over(r(true, false, false), "held").mean),
  heldFilter: two(over(r(false, true, false), "held").mean),
  heldDecon: two(over(r(false, false, true), "held").mean),
  hitNone: pct(over(none, "examHit").mean),
  heldHitNone: pct(over(none, "heldHit").mean),
  hitDedup: pct(over(r(true, false, false), "examHit").mean),
}

export function DataNum({ k }: { k: keyof typeof DATA_NUMBERS }) {
  return <span className="tabular">{DATA_NUMBERS[k]}</span>
}
