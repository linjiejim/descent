/* Numbers and replies the context engineering lesson quotes, rendered from the record. */
import { COMBOS, ENOUGH, judge, runOf, tally } from "./context-engineering-core"

const VALUES = {
  enough: ENOUGH.length,
  enoughOk: tally(ENOUGH).ok,
  min: runOf("10100").input,
  noisy: runOf("10101").input,
  all: runOf("11111").input,
  oldVerdict: judge("01100").verdict,
  all32: COMBOS.length,
  wrong: tally(COMBOS).wrong,
}

export function CtxNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]}</span>
}
