import data from "./sampling-numbers.json"

/** The numbers the lesson's text quotes, from scripts/data/inference/sampling-numbers.ts. */
const P = (x: number) => (x >= 0.0995 ? `${Math.round(x * 100)}%` : `${(x * 100).toFixed(1)}%`)

export const TEXT_NUMBERS = {
  vocab: String(data.vocab),
  coldTop: P(data.cold[0][1] as number),
  plainTop: P(data.plain[0][1] as number),
  hotTop: P(data.hot[0][1] as number),
  bedTop: P(data.bed[0][1] as number),
  keptSpring: String(data.keptTopP.spring),
  keptBed: String(data.keptTopP.bed),
  greedyDistinct: String(data.greedy.distinct),
  greedyShaped: String(data.greedy.shaped),
  oneDistinct: String(data.one.distinct),
  oneShaped: String(data.one.shaped),
  twoShaped: String(data.two.shaped),
  batch: String(data.one.n),
}

export function SampNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
