/* Numbers the context rot lesson quotes, rendered from the record. */
import { formatCount } from "@/lab"
import { cell, type Level, type Task } from "./context-rot-core"

export function RotNum({ task, level, k = "right" }: { task: Task; level: Level; k?: "right" | "n" | "tokens" }) {
  return <span className="tabular">{formatCount(cell(task, level)[k])}</span>
}
