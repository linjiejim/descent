import { COUNTS } from "./reasoning-runs.ts"

/* The counts of the recorded calls as the text quotes them: <ReasoningNum k="direct" />. */
export function ReasoningNum({ k }: { k: keyof typeof COUNTS }) {
  return <span className="tabular">{COUNTS[k]}</span>
}
