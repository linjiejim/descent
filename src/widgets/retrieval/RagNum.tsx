import { formatCount } from "@/lab"
import { HANDBOOK } from "./rag-handbook"
import { CHUNKS, KEEP, RECALL, SIZES } from "./rag-pipeline"
import { CASE_IDS, RUNS, answerInput, rightCount, trialOf } from "./rag-core"

/** Numbers and quotes the retrieval/rag text takes from the recorded runs. */
const VALUES = {
  sections: () => String(HANDBOOK.length),
  cases: () => String(CASE_IDS.length),
  calls: () => String(RUNS.totalCalls),
  smallChars: () => String(SIZES.small.chars),
  largeChars: () => String(SIZES.large.chars),
  smallChunks: () => String(CHUNKS.small.length),
  largeChunks: () => String(CHUNKS.large.length),
  recall: () => String(RECALL),
  keep: () => String(KEEP),
  small: () => String(rightCount("small")),
  medium: () => String(rightCount("medium")),
  large: () => String(rightCount("large")),
  none: () => String(rightCount("none")),
  mediumInput: () => formatCount(answerInput("medium")),
  largeInput: () => formatCount(answerInput("large")),
  bareDrill: () => trialOf("none", "drill").answer,
}

export function RagNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]()}</span>
}
