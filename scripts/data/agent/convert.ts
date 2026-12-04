/*
 * A raw recording (the provider's request and response bodies, as sent and received) → descent.replay/1.
 * Nothing the model output is reworded: text and tool calls are copied field by field, and each event keeps the
 * provider's own JSON in `raw` (requests: the whole request body; responses: the whole response body).
 */
import type { Message, Part, ReplayEvent, ReplayRecording, Usage } from "../../../src/lab/replay-format.ts"
import type { RunLog } from "./loop.ts"
import type { TokenCounts } from "./tokens.ts"
import type { Settings } from "./wires.ts"

export interface RawRecording {
  about: string
  format: "anthropic" | "openai"
  /** Path only; the host is not recorded. */
  endpoint: string
  recordedAt: string
  variant: { id: string; label: string; description: string; maxCalls: number }
  settings: Settings
  contextWindow: number
  run: RunLog
  tokenCounts: TokenCounts | null
}

const SCRIPT = "scripts/data/agent/record.ts"

const textOf = (content: unknown): string =>
  typeof content === "string" ? content : Array.isArray(content) ? content.filter((b: any) => b?.type === "text").map((b: any) => b.text).join("\n") : ""

/** One message in either wire format, vendor-neutral. Block types the replay has no row for (e.g. thinking) are left out here and stay in `raw`. */
export function neutralMessage(format: RawRecording["format"], m: any): Message {
  if (format === "openai") {
    if (m.role === "tool") return { role: "tool", content: [{ type: "tool_result", callId: m.tool_call_id, output: textOf(m.content) }] }
    const parts: Part[] = []
    if (m.content) parts.push({ type: "text", text: textOf(m.content) })
    for (const c of m.tool_calls ?? []) parts.push({ type: "tool_call", id: c.id, name: c.function.name, input: safeJson(c.function.arguments) })
    return { role: m.role === "assistant" ? "assistant" : "user", content: parts }
  }
  if (typeof m.content === "string") return { role: m.role, content: [{ type: "text", text: m.content }] }
  const parts: Part[] = []
  for (const b of m.content as any[]) {
    if (b.type === "text") parts.push({ type: "text", text: b.text })
    else if (b.type === "tool_use") parts.push({ type: "tool_call", id: b.id, name: b.name, input: b.input })
    else if (b.type === "tool_result") parts.push({ type: "tool_result", callId: b.tool_use_id, output: textOf(b.content), ...(b.is_error && { isError: true }) })
  }
  const onlyResults = parts.length > 0 && parts.every((p) => p.type === "tool_result")
  return { role: onlyResults ? "tool" : m.role, content: parts }
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s)
  } catch {
    return s
  }
}

export function usageOf(format: RawRecording["format"], res: any): Usage {
  if (format === "openai") {
    // DeepSeek also reports prompt_cache_hit_tokens; prompt_tokens includes the cached part either way
    const cached = res.usage?.prompt_tokens_details?.cached_tokens ?? res.usage?.prompt_cache_hit_tokens
    return { input: res.usage.prompt_tokens, output: res.usage.completion_tokens, ...(cached && { cachedInput: cached }) }
  }
  const u = res.usage
  // "Total input tokens in a request is the summation of input_tokens, cache_creation_input_tokens, and cache_read_input_tokens."
  const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
  return { input, output: u.output_tokens, ...(u.cache_read_input_tokens && { cachedInput: u.cache_read_input_tokens }) }
}

function replyOf(format: RawRecording["format"], res: any): { message: any; stopReason: string } {
  if (format === "openai") return { message: res.choices[0].message, stopReason: res.choices[0].finish_reason }
  return { message: { role: "assistant", content: res.content }, stopReason: res.stop_reason }
}

const withTokens = <T extends object>(x: T, n: number | null | undefined): T => (n == null ? x : { ...x, tokens: n })

export function toReplay(raw: RawRecording, task: string): ReplayRecording {
  const { format, run, tokenCounts: tc } = raw
  const events: ReplayEvent[] = []
  for (const c of run.calls) {
    const body = c.request as any
    const vendorMessages: any[] = format === "openai" ? body.messages.filter((m: any) => m.role !== "system") : body.messages
    const system: string | undefined = format === "openai" ? body.messages.find((m: any) => m.role === "system")?.content : body.system
    const tools: any[] | undefined = body.tools
    events.push({
      kind: "request",
      id: `call${c.call}-request`,
      call: c.call,
      at: c.sentAt,
      ...(system !== undefined && { system: withTokens({ text: system }, tc?.system) }),
      ...(tools && {
        tools: tools.map((t) => {
          const spec = format === "openai" ? { name: t.function.name, description: t.function.description, inputSchema: t.function.parameters } : { name: t.name, description: t.description, inputSchema: t.input_schema }
          return withTokens(spec, tc?.tools?.[spec.name])
        }),
      }),
      messages: vendorMessages.map((m, i) => withTokens(neutralMessage(format, m), tc?.messages[i])),
      params: Object.fromEntries(Object.entries(body).filter(([k]) => !["model", "system", "tools", "messages"].includes(k))),
      raw: body,
    })
    const reply = replyOf(format, c.response)
    events.push({
      kind: "response",
      id: `call${c.call}-response`,
      call: c.call,
      at: c.receivedAt,
      content: neutralMessage(format, reply.message).content,
      stopReason: reply.stopReason,
      usage: usageOf(format, c.response),
      raw: c.response,
    })
    for (const r of run.toolRuns.filter((t) => t.afterCall === c.call)) {
      events.push({ kind: "tool_run", id: `run-${r.id}`, at: r.startedAt, callId: r.id, name: r.name, input: r.input, durationMs: r.durationMs })
      events.push({ kind: "tool_result", id: `result-${r.id}`, at: r.startedAt + r.durationMs, callId: r.id, output: r.output, ...(r.isError && { isError: true }) })
    }
  }
  const firstResponse = run.calls[0]?.response as any
  return {
    format: "descent.replay/1",
    task,
    variant: { id: raw.variant.id, label: raw.variant.label, description: raw.variant.description },
    meta: {
      model: firstResponse?.model ?? raw.settings.model,
      provider: format === "anthropic" ? "Anthropic Messages API" : "OpenAI 兼容的 chat completions 接口",
      recordedAt: raw.recordedAt,
      script: SCRIPT,
      contextWindow: raw.contextWindow,
      tokenCounting: tc?.method ?? "每次调用的输入总数是接口报的真实值；这个接口没有计数端点，逐项不标 token 数。",
    },
    events,
  }
}
