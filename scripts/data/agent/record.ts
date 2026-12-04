/*
 * Record the refund task's variants against a real model, and convert them for the replay.
 *
 *   set -a; source <env file>; set +a
 *   node scripts/data/agent/record.ts [tools|none|limit ...]      (no argument: all three)
 *
 * Reads DESCENT_LLM_FORMAT (anthropic | openai), DESCENT_LLM_BASE_URL, DESCENT_LLM_MODEL, DESCENT_LLM_API_KEY,
 * DESCENT_LLM_CONTEXT_WINDOW (tokens, from the provider's docs on the day of recording), and optionally
 * DESCENT_LLM_MAX_TOKENS (default 1024), DESCENT_LLM_TEMPERATURE, DESCENT_LLM_SEED, DESCENT_LLM_EXTRA_BODY (JSON
 * merged into every request body, e.g. {"thinking":{"type":"disabled"}}).
 *
 * Writes public/data/agent/refund-<variant>.raw.json (every request body and response body, unedited, plus the
 * measurement requests for the token counts) and public/data/agent/refund-<variant>.json (descent.replay/1).
 * Request headers are never written. Before anything is written, the text is checked not to contain the API key.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { checkRecording } from "../../../src/lab/replay-format.ts"
import { toReplay, usageOf, type RawRecording } from "./convert.ts"
import { runAgent } from "./loop.ts"
import { countItems } from "./tokens.ts"
import { SYSTEM, TASK, VARIANTS, type Variant } from "./variants.ts"
import { WIRES, type Settings, type Wire } from "./wires.ts"

const OUT = path.resolve(import.meta.dirname, "../../../public/data/agent")

function env(name: string, required = true): string | undefined {
  const v = process.env[name]
  if (required && !v) throw new Error(`缺少环境变量 ${name}`)
  return v || undefined
}

/** Throws if `text` contains the secret. Called on every string before it is written or printed. */
export function assertNoSecret(text: string, secret: string): void {
  if (secret.length < 8) throw new Error("API key looks wrong (shorter than 8 characters); not checking against it")
  if (text.includes(secret)) throw new Error("refusing to write: the text contains the API key")
}

/** One HTTP request; the error text is scrubbed of the key before it is thrown. */
async function post(url: string, headers: Record<string, string>, body: unknown, secret: string): Promise<any> {
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).pathname}: ${text.split(secret).join("<key>").slice(0, 800)}`)
  return JSON.parse(text)
}

async function recordVariant(v: Variant, wire: Wire, settings: Settings, base: string, apiKey: string, contextWindow: number): Promise<void> {
  const headers = wire.headers(apiKey)
  const callModel = (body: Record<string, unknown>) => post(base + wire.path, headers, body, apiKey)
  process.stdout.write(`${v.id}: `)
  const run = await runAgent({ wire, settings, callModel, system: SYSTEM, task: TASK, tools: v.tools, maxCalls: v.maxCalls })
  console.log(`${run.calls.length} 次调用，${run.toolRuns.length} 次工具，停止：${run.stoppedBy}`)

  // per-item token counts
  const measure =
    wire.format === "anthropic"
      ? async (body: Record<string, unknown>) => {
          const { model, system, tools, messages } = body
          return (await post(`${base}/v1/messages/count_tokens`, headers, { model, system, tools, messages }, apiKey)).input_tokens as number
        }
      : async (body: Record<string, unknown>) => (await post(base + wire.path, headers, body, apiKey)).usage.prompt_tokens as number
  const tokenCounts = await countItems(run, {
    system: SYSTEM,
    tools: v.tools,
    tinyMessage: wire.userMessage("。"),
    bodyFor: (p) => wire.requestBody(p.system, p.messages, p.tools, { ...settings, maxTokens: 1 }),
    conversationOf: (req) => (req.messages as { role: string }[]).filter((m) => m.role !== "system"),
    measure,
    inputOf: (res) => usageOf(wire.format, res).input,
    outputOf: (res) => usageOf(wire.format, res).output,
  })

  const raw: RawRecording = {
    about:
      "原始记录：scripts/data/agent/record.ts 发出的每一个请求体和收到的每一个响应体，原样保存（请求头不保存）。tokenCounts.measurements 是为了逐项量 token 额外发的请求，不属于这次运行。",
    format: wire.format,
    endpoint: wire.path,
    recordedAt: new Date().toLocaleDateString("en-CA"), // local date, YYYY-MM-DD
    variant: { id: v.id, label: v.label, description: v.description, maxCalls: v.maxCalls },
    settings,
    contextWindow,
    run,
    tokenCounts,
  }
  const replay = toReplay(raw, TASK)
  const problems = checkRecording(replay)
  if (problems.length) throw new Error(`converted recording does not check:\n  ${problems.join("\n  ")}`)

  mkdirSync(OUT, { recursive: true })
  for (const [file, value] of [
    [`refund-${v.id}.raw.json`, raw],
    [`refund-${v.id}.json`, replay],
  ] as const) {
    const text = `${JSON.stringify(value, null, 2)}\n`
    assertNoSecret(text, apiKey)
    writeFileSync(path.join(OUT, file), text)
    console.log(`  写入 public/data/agent/${file}`)
  }
}

async function main() {
  const format = env("DESCENT_LLM_FORMAT") as keyof typeof WIRES
  const wire = WIRES[format]
  if (!wire) throw new Error(`DESCENT_LLM_FORMAT 应该是 anthropic 或 openai`)
  const base = env("DESCENT_LLM_BASE_URL")!.replace(/\/+$/, "")
  const apiKey = env("DESCENT_LLM_API_KEY")!
  const contextWindow = Number(env("DESCENT_LLM_CONTEXT_WINDOW"))
  if (!Number.isInteger(contextWindow) || contextWindow <= 0) throw new Error("DESCENT_LLM_CONTEXT_WINDOW 应该是正整数")
  const num = (name: string) => (env(name, false) === undefined ? undefined : Number(env(name, false)))
  const extra = env("DESCENT_LLM_EXTRA_BODY", false)
  const settings: Settings = {
    model: env("DESCENT_LLM_MODEL")!,
    maxTokens: num("DESCENT_LLM_MAX_TOKENS") ?? 1024,
    ...(num("DESCENT_LLM_TEMPERATURE") !== undefined && { temperature: num("DESCENT_LLM_TEMPERATURE") }),
    ...(num("DESCENT_LLM_SEED") !== undefined && { seed: num("DESCENT_LLM_SEED") }),
    ...(extra && { extra: JSON.parse(extra) }),
  }
  const wanted = process.argv.slice(2)
  const variants = wanted.length ? VARIANTS.filter((v) => wanted.includes(v.id)) : VARIANTS
  if (variants.length === 0) throw new Error(`没有这些变体：${wanted.join(" ")}（有 ${VARIANTS.map((v) => v.id).join(" ")}）`)
  console.log(`${format} · ${settings.model}`)
  for (const v of variants) await recordVariant(v, wire, settings, base, apiKey, contextWindow)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    const key = process.env.DESCENT_LLM_API_KEY
    const msg = err instanceof Error ? err.message : String(err)
    console.error(key ? msg.split(key).join("<key>") : msg)
    process.exit(1)
  })
}
