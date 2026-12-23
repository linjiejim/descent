/* Numbers the cost-latency lesson quotes, computed from the same functions as the lab. */
import { ANSWER, LENGTH_RATIO, bill } from "./cost-latency-core"

const VALUES = {
  ratio: LENGTH_RATIO.toFixed(1),
  answerDay: bill(ANSWER).perDay.toFixed(2),
  uncachedDay: bill({ ...ANSWER, cached: false }).perDay.toFixed(2),
  total: (bill(ANSWER).total / 1000).toFixed(2),
  first: (bill(ANSWER).first / 1000).toFixed(2),
}

export function CostNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]}</span>
}
