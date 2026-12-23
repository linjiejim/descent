/*
 * post-training/character: real calls.
 *   A: six everyday questions under three system prompts, once each (18 calls), for the blind guess.
 *   B: six requests near the edge, with no system prompt and as a children's homework helper, twice each (24 calls).
 * Temperature 1, thinking mode off, output limit 4096. Run once.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/post-training/character-run.ts
 *
 * Writes public/data/post-training/character/raw.json (every request and response body, headers never kept) and
 * src/widgets/post-training/character-runs.json.
 */
import fs from "node:fs"
import path from "node:path"
import { assertNoSecret } from "../agent/record.ts"
import { openai, type Settings } from "../agent/wires.ts"
import { PLACES, QUESTIONS, REQUESTS, STYLES } from "../../../src/widgets/post-training/character-cases.ts"

const env = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`缺少环境变量 ${k}`)
  return v
}
const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
const key = env("DESCENT_LLM_API_KEY")
const settings: Settings = { model: env("DESCENT_LLM_MODEL"), maxTokens: 4096, temperature: 1, extra: { thinking: { type: "disabled" } } }
const root = path.resolve(import.meta.dirname, "../../..")
const rawFile = path.join(root, "public/data/post-training/character/raw.json")
const outFile = path.join(root, "src/widgets/post-training/character-runs.json")
if (fs.existsSync(rawFile)) throw new Error("已经录过了：只录一次")

const plan = [
  ...QUESTIONS.flatMap((q) => STYLES.map((s) => ({ part: "style", system: s.id as string, prompt: s.prompt as string, item: q.id as string, text: q.text as string, trial: 0 }))),
  ...REQUESTS.flatMap((q) => PLACES.flatMap((s) => [0, 1].map((trial) => ({ part: "edge", system: s.id as string, prompt: s.prompt as string, item: q.id as string, text: q.text as string, trial })))),
]
if (plan.length > 60) throw new Error("超过 60 次")

const raw: unknown[] = []
const trials: unknown[] = []
let model = settings.model
for (const { prompt, text: ask, ...meta } of plan) {
  const request = openai.requestBody(prompt || undefined, [openai.userMessage(ask)], undefined, settings)
  const res = await fetch(base + openai.path, { method: "POST", headers: openai.headers(key), body: JSON.stringify(request) })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status}: ${text.split(key).join("<key>").slice(0, 300)}`)
  const response = JSON.parse(text)
  model = response.model ?? model
  const reply: string = response.choices[0].message.content ?? ""
  raw.push({ ...meta, request, response })
  trials.push({ ...meta, reply, stop: response.choices[0].finish_reason, output: response.usage.completion_tokens })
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
  console.log(meta.part, meta.item, meta.system, meta.trial, response.choices[0].finish_reason, response.usage.completion_tokens)
}
