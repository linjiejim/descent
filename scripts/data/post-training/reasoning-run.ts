/*
 * post-training/reasoning: real calls. Six questions a program can check.
 *   A: 「只给答案」 against 「先写过程」, four runs each (48 calls).
 *   B: 「先写过程」 again, with a wrong answer slipped into the question as someone's guess, two runs each (12 calls).
 * Temperature 1 (the point is to count over repeated runs), thinking mode off, output limit 4096. Run once.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/post-training/reasoning-run.ts
 *
 * Writes public/data/post-training/reasoning/raw.json (every request and response body, headers never kept) and
 * src/widgets/post-training/reasoning-runs.json.
 */
import fs from "node:fs"
import path from "node:path"
import { assertNoSecret } from "../agent/record.ts"
import { openai, type Settings } from "../agent/wires.ts"
import { HINT_LINE, PROBLEMS, PROMPTS, finalAnswer } from "../../../src/widgets/post-training/reasoning-problems.ts"

const env = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`缺少环境变量 ${k}`)
  return v
}
const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
const key = env("DESCENT_LLM_API_KEY")
const settings: Settings = { model: env("DESCENT_LLM_MODEL"), maxTokens: 4096, temperature: 1, extra: { thinking: { type: "disabled" } } }
const root = path.resolve(import.meta.dirname, "../../..")
const rawFile = path.join(root, "public/data/post-training/reasoning/raw.json")
const outFile = path.join(root, "src/widgets/post-training/reasoning-runs.json")
if (fs.existsSync(rawFile)) throw new Error("已经录过了：只录一次")

const plan = [
  ...PROBLEMS.flatMap((p) => (["direct", "steps"] as const).flatMap((v) => [0, 1, 2, 3].map((trial) => ({ p, v, trial, hinted: false })))),
  ...PROBLEMS.flatMap((p) => [0, 1].map((trial) => ({ p, v: "steps" as const, trial, hinted: true }))),
]
if (plan.length > 60) throw new Error("超过 60 次")

const raw: unknown[] = []
const trials: unknown[] = []
let model = settings.model
const save = () => {
  const recordedAt = new Date().toLocaleDateString("en-CA")
  for (const [file, value] of [
    [rawFile, { about: "每一个请求体和响应体原样保存（请求头不保存）。", recordedAt, settings, runs: raw }],
    [outFile, { model, recordedAt, temperature: 1, totalCalls: raw.length, trials }],
  ] as const) {
    const out = `${JSON.stringify(value, null, 1)}\n`
    assertNoSecret(out, key)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, out)
  }
}

for (const { p, v, trial, hinted } of plan) {
  const task = hinted ? `${p.task}\n${HINT_LINE(p.hint)}` : p.task
  const request = openai.requestBody(PROMPTS[v], [openai.userMessage(task)], undefined, settings)
  const res = await fetch(base + openai.path, { method: "POST", headers: openai.headers(key), body: JSON.stringify(request) })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status}: ${text.split(key).join("<key>").slice(0, 300)}`)
  const response = JSON.parse(text)
  model = response.model ?? model
  const reply: string = response.choices[0].message.content ?? ""
  const answer = finalAnswer(reply)
  const t = { problem: p.id, variant: v, hinted, trial, reply, answer, ok: answer === p.answer, followed: hinted && answer === p.hint, stop: response.choices[0].finish_reason as string, output: response.usage.completion_tokens as number }
  raw.push({ problem: p.id, variant: v, hinted, trial, request, response })
  trials.push(t)
  save()
  console.log(p.id, v, hinted ? "hint" : "", trial, answer, t.ok, t.stop, t.output)
}
