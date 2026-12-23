/*
 * evals/your-evals: a made-up shop's inbox sorted by a real model under two prompts. The thirty messages, the five
 * categories and the right answers are written for the lesson; the outputs are recorded once (60 calls).
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/evals/triage-suite.ts
 */
import path from "node:path"
import { recordSuite, type Suite } from "../agent/suite.ts"
import { MESSAGES, PROMPTS } from "../../../src/widgets/evals/triage-set.ts"

const suite: Suite = {
  id: "triage",
  outDir: path.resolve(import.meta.dirname, "../../../public/data/evals"),
  srcDir: path.resolve(import.meta.dirname, "../../../src/widgets/evals"),
  variants: PROMPTS.map((p) => ({ id: p.id, label: p.label, description: p.system })),
  cases: MESSAGES.map((m) => ({ id: m.id, task: m.text })),
  flow: (ctx, variant, c) => ctx.ask("分类", variant.description, c.task),
  judge: ({ answer }, _v, c) => {
    const gold = MESSAGES.find((m) => m.id === c.id)!.label
    return { ok: answer.trim() === gold, note: `应为「${gold}」` }
  },
}

await recordSuite(suite)
