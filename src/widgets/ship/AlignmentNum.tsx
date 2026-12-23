/* Numbers the alignment lesson quotes, computed by the lab's function. */
import { bestPick, pickBest } from "./alignment-core"

const VALUES = {
  best: String(bestPick(0.5).n),
  peak: bestPick(0.5).value.toFixed(2),
  far: pickBest(0.5, 4096).value.toFixed(2),
  one: pickBest(0.5, 1).value.toFixed(2),
}

export function AlignNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{VALUES[k]}</span>
}
