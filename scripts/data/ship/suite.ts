/*
 * The recording entry of chapter 7.5 (ship): a list of requests, sent one after another, each body and response kept.
 * Wire format and key check are the agent chapter's (../agent). With `stream: true` a request is also timed:
 * ms to the first piece of text, ms to the end.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/ship/<lesson>-suite.ts
 *
 * Writes public/data/ship/<id>.raw.json (unedited; request headers are never kept) and src/widgets/ship/<id>-runs.json.
 * Temperature 0, thinking off, at most 60 calls per lesson. Run once; the lesson says what was recorded.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { assertNoSecret } from "../agent/record.ts"
import { openai, type Settings } from "../agent/wires.ts"

export interface Job {
  id: string
  system?: string
  user: string
  /** Overrides DESCENT_LLM_MODEL. */
  model?: string
  maxTokens?: number
  stream?: boolean
}

export interface Run {
  id: string
  model: string
  text: string
  finish: string
  input: number
  output: number
  cacheHit: number
  /** Only on streamed requests. */
  firstMs?: number
  totalMs?: number
}

export interface Runs {
  about: string
  recordedAt: string
  temperature: number
  totalCalls: number
  runs: Run[]
}

const ROOT = path.resolve(import.meta.dirname, "../../..")

export async function record(id: string, jobs: Job[]): Promise<Runs> {
  if (jobs.length > 60) throw new Error(`${jobs.length} 次调用，超过 60`)
  const env = (k: string) => {
    const v = process.env[k]
    if (!v) throw new Error(`缺少环境变量 ${k}`)
    return v
  }
  const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
  const key = env("DESCENT_LLM_API_KEY")
  const recordedAt = new Date().toLocaleDateString("en-CA")
  const runs: Run[] = []
  const raw: unknown[] = []
  for (const job of jobs) {
    const settings: Settings = { model: job.model ?? env("DESCENT_LLM_MODEL"), maxTokens: job.maxTokens ?? 2048, temperature: 0, extra: { thinking: { type: "disabled" } } }
    const messages = [openai.userMessage(job.user)]
    const body: Record<string, unknown> = openai.requestBody(job.system, messages, undefined, settings)
    if (job.stream) Object.assign(body, { stream: true, stream_options: { include_usage: true } })
    const started = performance.now()
    const res = await fetch(base + openai.path, { method: "POST", headers: openai.headers(key), body: JSON.stringify(body) })
    if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).split(key).join("<key>").slice(0, 300)}`)
    let run: Run
    let response: unknown
    if (!job.stream) {
      const json = (await res.json()) as any
      response = json
      const c = json.choices[0]
      run = { id: job.id, model: json.model, text: c.message.content ?? "", finish: c.finish_reason, input: json.usage.prompt_tokens, output: json.usage.completion_tokens, cacheHit: json.usage.prompt_cache_hit_tokens ?? 0 }
    } else {
      let buffer = ""
      let text = ""
      let firstMs: number | undefined
      let last: any
      let usage: any
      let finish = ""
      const chunks: unknown[] = []
      const decoder = new TextDecoder()
      for await (const bytes of res.body as any) {
        buffer += decoder.decode(bytes, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop()!
        for (const line of lines) {
          if (!line.startsWith("data: ") || line === "data: [DONE]") continue
          const chunk = JSON.parse(line.slice(6))
          chunks.push(chunk)
          last = chunk
          usage = chunk.usage ?? usage
          const choice = chunk.choices?.[0]
          if (choice?.delta?.content) {
            firstMs ??= performance.now() - started
            text += choice.delta.content
          }
          finish = choice?.finish_reason ?? finish
        }
      }
      response = chunks
      run = { id: job.id, model: last.model, text, finish, input: usage.prompt_tokens, output: usage.completion_tokens, cacheHit: usage.prompt_cache_hit_tokens ?? 0, firstMs: Math.round(firstMs!), totalMs: Math.round(performance.now() - started) }
    }
    runs.push(run)
    raw.push({ id: job.id, request: body, response, ...(job.stream && { firstMs: run.firstMs, totalMs: run.totalMs }) })
    const summary: Runs = { about: `${id} 的汇总。原文在 public/data/ship/${id}.raw.json。`, recordedAt, temperature: 0, totalCalls: runs.length, runs }
    for (const [file, value] of [
      [path.join(ROOT, "public/data/ship", `${id}.raw.json`), { about: "请求体和响应体原样保存（请求头不保存）。", recordedAt, runs: raw }],
      [path.join(ROOT, "src/widgets/ship", `${id}-runs.json`), summary],
    ] as const) {
      const out = `${JSON.stringify(value, null, 1)}\n`
      assertNoSecret(out, key)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, out)
    }
    console.log(`${job.id}: ${run.input}+${run.output} ${run.finish}${run.firstMs ? ` 首字 ${run.firstMs}ms 全部 ${run.totalMs}ms` : ""} ${run.text.slice(0, 80).replace(/\n/g, " ")}`)
  }
  return { about: "", recordedAt, temperature: 0, totalCalls: runs.length, runs }
}
