/* Numbers the prompt caching lesson quotes, rendered from the record. */
import { formatCount } from "@/lab"
import { ORDERS, runOf, steadyOf } from "./prompt-caching-core"

const VALUES = {
  hit: runOf("mtq-1").cacheHit,
  input: runOf("mtq-1").input,
  timeFirst: steadyOf(ORDERS[2]).hit,
  edit: runOf("edit").cacheHit,
  same: runOf("same").cacheHit,
}

export function CacheNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{formatCount(VALUES[k])}</span>
}
