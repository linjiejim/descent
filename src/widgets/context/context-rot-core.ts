/* What the lab, the page and the tests read off the recorded answers (context-rot-runs.json and the control). */
import runs from "./context-rot-runs.json"
import control from "./context-rot-control-runs.json"
import { SEEDS, SIZES, TASKS, idOf, type Size, type Task } from "./context-rot-shop.ts"

export const RUNS = runs
export const CONTROL = control

/** The levels of the experiment, from only the needed lines to the longest log. */
export type Level = "bare" | Size
export const LEVELS: { id: Level; label: string; lines: string }[] = [
  { id: "bare", label: "只有要用的", lines: "1 或 5 行" },
  ...SIZES.map((s) => ({ id: s.id as Level, label: s.label, lines: `${s.lines} 行` })),
]

export const answersOf = (task: Task, level: Level) => (level === "bare" ? CONTROL.runs.filter((r) => r.id === task) : SEEDS.map((s) => RUNS.runs.find((r) => r.id === idOf(task, level, s))!))

export const isRight = (task: Task, text: string) => {
  const gold = TASKS.find((t) => t.id === task)!.gold
  return task === "sum" ? text.trim() === gold : text.includes(gold)
}

export function cell(task: Task, level: Level) {
  const runs = answersOf(task, level)
  return {
    n: runs.length,
    right: runs.filter((r) => isRight(task, r.text)).length,
    texts: runs.map((r) => r.text.trim()),
    tokens: Math.round(runs.reduce((s, r) => s + r.input, 0) / runs.length),
  }
}

/** The shortest level with a wrong answer, or "never". */
export const firstWrong = (task: Task): Level | "never" => LEVELS.find((l) => cell(task, l.id).right < cell(task, l.id).n)?.id ?? "never"

export { SEEDS, SIZES, TASKS }
export type { Size, Task }
