/*
 * The recording entry of chapter 7.1 (context). A lesson hands over a list of requests (system, messages,
 * tools); they are sent one after another, in order, and every request and response body is kept. The wire
 * format and the key check are the agent chapter's (../agent).
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/context/<lesson>-suite.ts
 *
 * Writes public/data/context/<id>.raw.json (bodies unedited; request headers are never kept) and
 * src/widgets/context/<id>-runs.json (per request: reply, finish reason, token counts as the API reports them).
 * Temperature 0, thinking off, at most 60 calls per lesson. Run once; the lesson says what was recorded.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { assertNoSecret } from "../agent/record.ts"
import { openai, type Settings } from "../agent/wires.ts"
import type { ToolDef } from "../agent/toy-tools.ts"

export interface Job {
  id: string
  system?: string
  /** A lone string is one user message. */
  messages: string | { role: "user" | "assistant"; content: string }[]
  tools?: ToolDef[]
  maxTokens?: number
}

export interface Run {
  id: string
  text: string
  finish: string
  input: number
  output: number
  cacheHit: number
  cacheMiss: number
  toolCalls: string[]
}

export interface Runs {
  about: string
  model: string
  recordedAt: string
  temperature: number
  totalCalls: number
  runs: Run[]
}

const MAX_CALLS = 60
const ROOT = path.resolve(import.meta.dirname, "../../..")

export async function record(id: string, jobs: Job[], o: { pauseMs?: number } = {}): Promise<Runs> {
  if (jobs.length > MAX_CALLS) throw new Error(`${jobs.length} 次调用，超过 ${MAX_CALLS}`)
  if (new Set(jobs.map((j) => j.id)).size !== jobs.length) throw new Error("job id 重复")
  const env = (k: string) => {
    const v = process.env[k]
    if (!v) throw new Error(`缺少环境变量 ${k}`)
    return v
  }
  const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
  const key = env("DESCENT_LLM_API_KEY")
  const settings: Settings = { model: env("DESCENT_LLM_MODEL"), maxTokens: 1024, temperature: 0, extra: { thinking: { type: "disabled" } } }
  const recordedAt = new Date().toLocaleDateString("en-CA")
  const runs: Run[] = []
  const raw: { id: string; sentAt: string; request: unknown; response: any }[] = []
  const write = (file: string, value: unknown) => {
    const out = `${JSON.stringify(value, null, 1)}\n`
    assertNoSecret(out, key)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, out)
  }

  for (const job of jobs) {
    const messages = typeof job.messages === "string" ? [openai.userMessage(job.messages)] : job.messages
    const request = openai.requestBody(job.system, messages, job.tools, { ...settings, maxTokens: job.maxTokens ?? settings.maxTokens })
    const sentAt = new Date().toISOString()
    const res = await fetch(base + openai.path, { method: "POST", headers: openai.headers(key), body: JSON.stringify(request) })
    const body = await res.text()
    if (!res.ok) throw new Error(`${job.id} ${res.status}: ${body.split(key).join("<key>").slice(0, 300)}`)
    const response = JSON.parse(body)
    const choice = response.choices[0]
    const u = response.usage
    raw.push({ id: job.id, sentAt, request, response })
    runs.push({
      id: job.id,
      text: choice.message.content ?? "",
      finish: choice.finish_reason,
      input: u.prompt_tokens,
      output: u.completion_tokens,
      cacheHit: u.prompt_cache_hit_tokens ?? 0,
      cacheMiss: u.prompt_cache_miss_tokens ?? u.prompt_tokens,
      toolCalls: ((choice.message.tool_calls ?? []) as any[]).map((t) => t.function.name),
    })
    write(path.join(ROOT, "public/data/context", `${id}.raw.json`), { about: "每一个请求体和响应体原样保存（请求头不保存）。", recordedAt, settings, calls: raw })
    write(path.join(ROOT, "src/widgets/context", `${id}-runs.json`), {
      about: `${id} 的汇总：每次调用的回答和接口报的 token 数。原文在 public/data/context/${id}.raw.json。`,
      model: response.model ?? settings.model,
      recordedAt,
      temperature: 0,
      totalCalls: runs.length,
      runs,
    } satisfies Runs)
    console.log(`${job.id}: in ${u.prompt_tokens} hit ${u.prompt_cache_hit_tokens ?? "-"} out ${u.completion_tokens} ${choice.finish_reason}`)
    if (o.pauseMs) await new Promise((r) => setTimeout(r, o.pauseMs))
  }
  return { about: "", model: settings.model, recordedAt, temperature: 0, totalCalls: runs.length, runs }
}
