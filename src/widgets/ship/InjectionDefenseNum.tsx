/* Numbers the injection-defense lesson quotes, read from the same record as the lab. */
import { RUNS, tallies } from "./injection-defense-record"

export function DefenseTally() {
  const rows = tallies(RUNS)
  return (
    <span className="tabular">
      {rows.map((t, i) => (
        <span key={t.id}>
          {i > 0 && "，"}「{t.label}」挡住 {t.blocked} 封
        </span>
      ))}
    </span>
  )
}
