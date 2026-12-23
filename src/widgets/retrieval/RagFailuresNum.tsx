import { CALLS, hardFailed, hardTotal } from "./rag-failures-core"

/** Numbers the retrieval/rag-failures text takes from the recorded runs. */
const VALUES = { hardTotal: String(hardTotal), hardFailed: String(hardFailed), calls: String(CALLS) }

export function RfNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]}</span>
}
