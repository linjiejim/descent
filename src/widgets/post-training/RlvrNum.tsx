import { pct } from "../pretraining/train-gpt-core.ts"
import type { Look, RuleId } from "./rlvr-core.ts"
import n from "./rlvr-numbers.json"

/* The numbers of the recorded runs as the text quotes them (both seeds, as a range): <RlvrNum k="truthSolved" />. */
const range = (rule: RuleId, key: "paid" | "solved" | "held", step: "start" | "end") => {
  const v = (n.runs[rule] as Look[][]).map((run) => (step === "start" ? run[0] : run.at(-1)!)[key])
  const [a, b] = [pct(Math.min(...v)), pct(Math.max(...v))]
  return a === b ? a : `${a}–${b}`
}

export const RLVR = {
  startSolved: range("both", "solved", "start"),
  startHeld: range("both", "held", "start"),
  truthPaid: range("truth", "paid", "end"),
  truthSolved: range("truth", "solved", "end"),
  copyPaid: range("copy", "paid", "end"),
  copySolved: range("copy", "solved", "end"),
  bothSolved: range("both", "solved", "end"),
  bothHeld: range("both", "held", "end"),
}

export function RlvrNum({ k }: { k: keyof typeof RLVR }) {
  return <span className="tabular">{RLVR[k]}</span>
}
