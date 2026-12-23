/* What the lab, the page and the tests read off the recorded runs. */
import runs from "./computer-use-runs.json"
import { CASES, grade, replay, type Action } from "./computer-use-app.ts"

export const RUNS = runs
export type Way = "shot" | "text"
export const WAYS: { id: Way; label: string }[] = [
  { id: "shot", label: "看截图" },
  { id: "text", label: "读屏文本" },
]

export function trialOf(caseId: string, way: Way) {
  const t = runs.trials.find((x) => x.case === caseId && x.variant === way)!
  const steps = t.steps.map((s, i) => ({
    ...s,
    actions: s.actions as Action[],
    report: i === t.steps.length - 1 ? t.report : "",
  }))
  return { ...t, steps, ...grade(replay(caseId, steps.flatMap((s) => s.actions))) }
}

export const TABLE = CASES.flatMap((c) => WAYS.map((w) => ({ case: c, way: w, t: trialOf(c.id, w.id) })))

export const describe = (a: Action) => (a.kind === "click" ? `点 (${Math.round(a.x)}, ${Math.round(a.y)})` : `打字「${a.text}」`)
export { CASES }
