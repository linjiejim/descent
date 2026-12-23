/** The numbers the text of pretraining/scale quotes, all from the recorded runs. */
import { BUDGETS, DATA, best, loss, pointOf, two, wan } from "./scale-core"

export const SCALE_NUMBERS = {
  small: wan(best(0).params),
  mid: wan(best(1).params),
  big: wan(best(2).params),
  bigTokens: wan(best(2).tokens),
  smallTokens: wan(best(0).tokens),
  times: String(Math.round(BUDGETS[2] / BUDGETS[0])),
  largest: wan(pointOf(2, 96).params),
  largestLoss: two(loss(pointOf(2, 96))),
  bestLoss: two(loss(best(2))),
  corpus: wan(DATA.trainTokens),
  vocab: String(DATA.vocab),
}

export function ScaleNum({ k }: { k: keyof typeof SCALE_NUMBERS }) {
  return <span className="tabular">{SCALE_NUMBERS[k]}</span>
}
