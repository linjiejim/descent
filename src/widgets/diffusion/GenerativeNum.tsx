import { roundNumbers } from "./generative-core"

const n = roundNumbers("moons")
export const TEXT_NUMBERS = { memoCells: String(n.memoCells), memoCaught: String(n.memoCaught), memo: n.memo.toFixed(2), truth: n.truth.toFixed(2), blank: n.blank.toFixed(2) }

export function GenNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
