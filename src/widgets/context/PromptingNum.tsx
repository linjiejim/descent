/* Scores the prompting lesson quotes, rendered from the record. */
import { SCORES } from "./prompting-core"

export function Score({ combo, k = "ok" }: { combo: string; k?: "ok" | "readable" | "n" }) {
  return <span className="tabular">{SCORES[combo][k]}</span>
}
