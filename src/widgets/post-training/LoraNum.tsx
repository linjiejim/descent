import n from "./lora-numbers.json"
import { pct } from "../pretraining/train-gpt-core.ts"

/* The numbers of the recorded sweep as the text quotes them (scripts/data/post-training/lora-run.ts): <LoraNum k="range1" />. */
const row = (rank: number) => n.rows.find((r) => r.rank === rank)!
const range = (rank: number) => {
  const f = row(rank).runs.map((r) => r.follow)
  return `${pct(Math.min(...f))}–${pct(Math.max(...f))}`
}

export const LORA = {
  total: String(n.total),
  count1: String(row(1).trainable),
  count8: String(row(8).trainable),
  share1: pct(row(1).trainable / n.total),
  share8: pct(row(8).trainable / n.total),
  range1: range(1),
  range2: range(2),
  range4: range(4),
  range8: range(8),
  rangeFull: range(0),
}

export function LoraNum({ k }: { k: keyof typeof LORA }) {
  return <span className="tabular">{LORA[k]}</span>
}
