import { PASSAGES, QUESTIONS, ROWS, TABLE, TOTALS, rank } from "./vector-search-core"

/** Numbers the retrieval/vector-search text quotes, computed by the same functions as the experiment. */
const home = QUESTIONS.find((q) => q.id === "home")!

const VALUES = {
  passages: String(PASSAGES.length),
  questions: String(TOTALS.questions),
  dim: String(TABLE.dim),
  keyword: String(TOTALS.keyword),
  vector: String(TOTALS.vector),
  either: String(TOTALS.either),
  both: String(TOTALS.both),
  homeVector: String(ROWS.find((r) => r.q.id === "home")!.vector),
  homeKeywordFound: String(rank("keyword", home.text).order.length),
}

export function VsNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]}</span>
}
