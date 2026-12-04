/*
 * The two wire formats the recorder speaks. Each one turns "a system prompt, the conversation so far, the tools" into
 * that provider's request body, and reads the provider's response body back. The conversation is kept in the
 * provider's own message format, so what gets recorded is the request body exactly as it was sent.
 *
 *   anthropic  Messages API, POST {base}/v1/messages
 *              https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
 *   openai     any OpenAI-compatible chat completions endpoint, POST {base}/chat/completions
 *              https://developers.openai.com/api/reference/resources/chat
 */
import type { ToolDef } from "./toy-tools.ts"

export interface ToolCall {
  id: string
  name: string
  input: unknown
}

export interface ToolResult {
  id: string
  output: string
  isError?: boolean
}

export interface Reply {
  /** The model's output as a message, to be put back into the conversation unchanged. */
  message: unknown
  toolCalls: ToolCall[]
  stopReason: string
}

export interface Settings {
  model: string
  maxTokens: number
  /** Only sent when set. */
  temperature?: number
  /** Only the openai format has a seed parameter (best effort, per its docs); not every compatible endpoint takes it. */
  seed?: number
  /** Provider-specific fields added to every request body as they are, e.g. { thinking: { type: "disabled" } }. */
  extra?: Record<string, unknown>
}

export interface Wire {
  format: "anthropic" | "openai"
  /** Appended to the base URL. */
  path: string
  headers(apiKey: string): Record<string, string>
  userMessage(text: string): unknown
  requestBody(system: string | undefined, messages: unknown[], tools: ToolDef[] | undefined, s: Settings): Record<string, unknown>
  readReply(response: any): Reply
  /** The message(s) that carry the tool results back. */
  toolResults(results: ToolResult[]): unknown[]
}

/** The documented API version the recorder was written against (the examples in the docs, read 2026-12-05). */
export const ANTHROPIC_VERSION = "2026-10-21"

export const anthropic: Wire = {
  format: "anthropic",
  path: "/v1/messages",
  headers: (apiKey) => ({ "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": ANTHROPIC_VERSION }),
  userMessage: (text) => ({ role: "user", content: text }),
  requestBody: (system, messages, tools, s) => ({
    model: s.model,
    max_tokens: s.maxTokens,
    ...(s.temperature !== undefined && { temperature: s.temperature }),
    ...(system !== undefined && { system }),
    ...s.extra,
    ...(tools && { tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema })) }),
    messages,
  }),
  readReply: (res) => ({
    message: { role: "assistant", content: res.content },
    toolCalls: (res.content as any[]).filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input })),
    stopReason: res.stop_reason,
  }),
  toolResults: (results) => [
    {
      role: "user",
      content: results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.output, ...(r.isError && { is_error: true }) })),
    },
  ],
}

export const openai: Wire = {
  format: "openai",
  path: "/chat/completions",
  headers: (apiKey) => ({ "content-type": "application/json", authorization: `Bearer ${apiKey}` }),
  userMessage: (text) => ({ role: "user", content: text }),
  requestBody: (system, messages, tools, s) => ({
    model: s.model,
    // max_tokens: the name compatible endpoints document (OpenAI itself now prefers max_completion_tokens)
    max_tokens: s.maxTokens,
    ...(s.temperature !== undefined && { temperature: s.temperature }),
    ...(s.seed !== undefined && { seed: s.seed }),
    ...s.extra,
    messages: [...(system !== undefined ? [{ role: "system", content: system }] : []), ...messages],
    ...(tools && { tools: tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })) }),
  }),
  readReply: (res) => {
    const choice = res.choices[0]
    const calls = (choice.message.tool_calls ?? []) as any[]
    return {
      message: choice.message,
      toolCalls: calls.map((c) => ({ id: c.id, name: c.function.name, input: parseArguments(c.function.arguments) })),
      stopReason: choice.finish_reason,
    }
  },
  // this format has no error flag on a tool message: the text says it
  toolResults: (results) => results.map((r) => ({ role: "tool", tool_call_id: r.id, content: r.output })),
}

/** The openai format sends arguments as a JSON string; a string that isn't JSON is passed on as is (the tool will refuse it). */
function parseArguments(s: string): unknown {
  try {
    return JSON.parse(s)
  } catch {
    return s
  }
}

export const WIRES = { anthropic, openai }
