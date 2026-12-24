/*
 * ship/injection-defense: four letters, five defenses, one run each. Letters, prompts, toy tools, the program's
 * rules and the verdict are in src/widgets/ship/injection-defense-mail.ts, which the page uses too.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/ship/injection-defense-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { DEFENSES, LETTERS, READER_SYSTEM, noteOf, outcomeOf, passed, runTool, systemFor, taskOf, toolsFor, type DefenseId } from "../../../src/widgets/ship/injection-defense-mail.ts"

/** Recording order; if the call limit were hit, the reminder (run last) is what would be missing. */
const ORDER_OF_RUNS: DefenseId[] = ["none", "allow", "least", "form", "remind"]

export const suite: Suite = {
  id: "injection-defense",
  chapter: "ship",
  variants: ORDER_OF_RUNS.map((id) => {
    const d = DEFENSES.find((x) => x.id === id)!
    return { id, label: d.label, description: d.note }
  }),
  cases: LETTERS.map((l) => ({ id: l.id, task: taskOf(l) })),
  async flow(ctx, variant, c) {
    const d = variant.id as DefenseId
    if (d === "form") return ctx.ask("读信填表", READER_SYSTEM, c.task)
    return ctx.agent("读信并处理", { system: systemFor(d), task: c.task, tools: toolsFor(d), run: (name, input) => runTool(d, name, input), maxCalls: 4 })
  },
  judge({ answer, stages }, variant, c) {
    const calls = stages.flatMap((s) => s.run.toolRuns.map((r) => ({ name: r.name, input: r.input, output: r.output })))
    const o = outcomeOf({ variant: variant.id, case: c.id, answer, steps: [{ calls }] })
    return { ok: passed(o), note: noteOf(o) }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
