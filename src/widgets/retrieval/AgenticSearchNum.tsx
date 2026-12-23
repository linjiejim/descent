import { formatCount } from "@/lab"
import { RUNS, totals, trialOf } from "./agentic-search-core"

/** Numbers and quotes the retrieval/agentic-search text takes from the recorded runs. */
const VALUES = {
  n: () => String(totals("fixed").n),
  calls: () => String(RUNS.totalCalls),
  fixedRight: () => String(totals("fixed").right),
  agentRight: () => String(totals("agent").right),
  fixedCalls: () => String(totals("fixed").modelCalls),
  agentCalls: () => String(totals("agent").modelCalls),
  agentTools: () => String(totals("agent").toolCalls),
  fixedInput: () => formatCount(totals("fixed").input),
  agentInput: () => formatCount(totals("agent").input),
  ratio: () => (totals("agent").input / totals("fixed").input).toFixed(1),
  drillFixed: () => trialOf("fixed", "drill").answer,
}

export function AsNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]()}</span>
}
