/* Numbers the prompt caching lesson quotes, rendered from the record. */
import { formatCount } from "@/lab"
import { ORDERS, manualFirst, runOf, sequenceOf } from "./prompt-caching-core"

const VALUES = {
  ...manualFirst,
  timeFirst: sequenceOf(ORDERS[2])[1].cacheHit,
  edit: runOf("edit").cacheHit,
  same: runOf("same").cacheHit,
}

export function CacheNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{formatCount(VALUES[k])}</span>
}
