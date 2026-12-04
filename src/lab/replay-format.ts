/*
 * The replay format: one real run of a program that calls a large language model, as recorded by a script in
 * scripts/data/<chapter>/, vendor-neutral. A recording script translates the provider's request and response
 * bodies into these events and keeps the provider's own JSON in `raw`, so nothing is retold, only reshaped.
 *
 * One file is one recording. A task can have several variants (with tools / without / at most 3 calls): each is a
 * recording of its own with the same `task` and its own `variant`.
 *
 * Who did what is in the event kind, and the replay shows it on every line:
 *   request      the program sends the model everything it will see in this call
 *   response     the model's output: text and/or tool calls (the only thing the model produces)
 *   tool_run     the program runs a tool the model asked for
 *   tool_result  the program puts the tool's result back, to be sent in the next request
 */

export const REPLAY_FORMAT = "descent.replay/1"

export interface ReplayRecording {
  format: typeof REPLAY_FORMAT
  /** One line: what the program asked the model to get done. Same for every variant of a task. */
  task: string
  variant: {
    id: string
    /** Short, for the switcher: 「有工具」. */
    label: string
    /** One sentence: what is different in this run. */
    description?: string
  }
  meta: ReplayMeta
  events: ReplayEvent[]
}

export interface ReplayMeta {
  /** The model as the API named it. */
  model: string
  /** For the record only; nothing in the course depends on it. */
  provider?: string
  /** YYYY-MM-DD. */
  recordedAt: string
  /** The recording script, a path in this repository. */
  script: string
  /** The model's context window in tokens: the usage bar is drawn against it. */
  contextWindow: number
  /** How the per-item token counts were made (the API reports totals per call only). */
  tokenCounting?: string
  /** Hand-written test data. Shown with a warning; never ship one as a lesson's recording. */
  fixture?: boolean
}

export interface Usage {
  /** Input tokens billed for this call. */
  input: number
  output: number
  /** Of `input`, read from the provider's prompt cache. */
  cachedInput?: number
}

export type Part =
  | { type: "text"; text: string }
  | { type: "tool_call"; id: string; name: string; input: unknown }
  | { type: "tool_result"; callId: string; output: string; isError?: boolean }

export interface Message {
  role: "user" | "assistant" | "tool"
  content: Part[]
  /** Tokens this message takes in the context, counted by the recording script. */
  tokens?: number
}

export interface ToolSpec {
  name: string
  description: string
  /** JSON Schema of the input. */
  inputSchema: unknown
  tokens?: number
}

interface EventBase {
  /** Unique within the recording. */
  id: string
  /** Milliseconds since the run started. */
  at?: number
  /** The provider's own JSON for this step, unedited (may be trimmed, never rewritten). */
  raw?: unknown
}

export interface RequestEvent extends EventBase {
  kind: "request"
  /** 1, 2, 3 … the n-th call to the model in this run. */
  call: number
  system?: { text: string; tokens?: number }
  tools?: ToolSpec[]
  /** Every message the model is sent, in order. */
  messages: Message[]
  /** Sampling settings and the like (temperature, max tokens). */
  params?: Record<string, unknown>
}

export interface ResponseEvent extends EventBase {
  kind: "response"
  call: number
  content: Part[]
  /** Why the output ended: "end_turn", "tool_use", "max_tokens" … as the provider said it. */
  stopReason: string
  usage: Usage
}

export interface ToolRunEvent extends EventBase {
  kind: "tool_run"
  /** The tool_call part's id this answers. */
  callId: string
  name: string
  input: unknown
  durationMs?: number
}

export interface ToolResultEvent extends EventBase {
  kind: "tool_result"
  callId: string
  output: string
  isError?: boolean
}

export type ReplayEvent = RequestEvent | ResponseEvent | ToolRunEvent | ToolResultEvent

/** Model output vs. what the program does: the distinction a replay exists to show. */
export const actorOf = (e: ReplayEvent): "model" | "program" => (e.kind === "response" ? "model" : "program")

// ---------- runtime check ----------

type Check = (v: unknown, path: string, out: string[]) => void

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

const str: Check = (v, p, out) => void (typeof v === "string" || out.push(`${p}: expected a string`))
const optStr: Check = (v, p, out) => void (v === undefined || str(v, p, out))
const count: Check = (v, p, out) => void ((typeof v === "number" && Number.isInteger(v) && v >= 0) || out.push(`${p}: expected a whole number ≥ 0`))
const optCount: Check = (v, p, out) => void (v === undefined || count(v, p, out))
const optBool: Check = (v, p, out) => void (v === undefined || typeof v === "boolean" || out.push(`${p}: expected true or false`))

function obj(v: unknown, p: string, out: string[], fields: Record<string, Check>) {
  if (!isObj(v)) return void out.push(`${p}: expected an object`)
  for (const [k, check] of Object.entries(fields)) check(v[k], `${p}.${k}`, out)
}

const list =
  (item: Check): Check =>
  (v, p, out) => {
    if (!Array.isArray(v)) return void out.push(`${p}: expected a list`)
    v.forEach((x, i) => item(x, `${p}[${i}]`, out))
  }

const part: Check = (v, p, out) => {
  if (!isObj(v)) return void out.push(`${p}: expected an object`)
  if (v.type === "text") return obj(v, p, out, { text: str })
  if (v.type === "tool_call") return obj(v, p, out, { id: str, name: str })
  if (v.type === "tool_result") return obj(v, p, out, { callId: str, output: str, isError: optBool })
  out.push(`${p}.type: expected "text", "tool_call" or "tool_result"`)
}

const message: Check = (v, p, out) => {
  obj(v, p, out, { content: list(part), tokens: optCount })
  if (isObj(v) && !["user", "assistant", "tool"].includes(v.role as string)) out.push(`${p}.role: expected "user", "assistant" or "tool"`)
}

const event: Check = (v, p, out) => {
  if (!isObj(v)) return void out.push(`${p}: expected an object`)
  const base = { id: str, at: optCount }
  switch (v.kind) {
    case "request":
      obj(v, p, out, {
        ...base,
        call: count,
        messages: list(message),
        system: (s, sp, o) => s === undefined || obj(s, sp, o, { text: str, tokens: optCount }),
        tools: (t, tp, o) => t === undefined || list((x, xp, xo) => obj(x, xp, xo, { name: str, description: str, tokens: optCount }))(t, tp, o),
      })
      return
    case "response":
      obj(v, p, out, { ...base, call: count, content: list(part), stopReason: str, usage: (u, up, o) => obj(u, up, o, { input: count, output: count, cachedInput: optCount }) })
      return
    case "tool_run":
      obj(v, p, out, { ...base, callId: str, name: str, durationMs: optCount })
      return
    case "tool_result":
      obj(v, p, out, { ...base, callId: str, output: str, isError: optBool })
      return
  }
  out.push(`${p}.kind: expected "request", "response", "tool_run" or "tool_result"`)
}

/**
 * Problems with a recording, as readable lines ("events[3].usage.input: expected a whole number ≥ 0"); empty
 * when it is valid. Beyond the shapes: ids are unique, a response answers a request of the same call, every
 * tool_run answers a tool call the model made, every tool_result follows its tool_run.
 */
export function checkRecording(v: unknown): string[] {
  const out: string[] = []
  if (!isObj(v)) return ["recording: expected an object"]
  if (v.format !== REPLAY_FORMAT) out.push(`format: expected "${REPLAY_FORMAT}"`)
  obj(v, "recording", out, {
    task: str,
    variant: (x, p, o) => obj(x, p, o, { id: str, label: str, description: optStr }),
    meta: (x, p, o) => {
      obj(x, p, o, { model: str, provider: optStr, recordedAt: str, script: str, contextWindow: count, tokenCounting: optStr, fixture: optBool })
      if (isObj(x) && typeof x.recordedAt === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(x.recordedAt)) o.push(`${p}.recordedAt: expected YYYY-MM-DD`)
      if (isObj(x) && x.contextWindow === 0) o.push(`${p}.contextWindow: must be more than 0`)
    },
    events: list(event),
  })
  if (out.length || !Array.isArray(v.events)) return out.map((s) => s.replace(/^recording\./, ""))

  // what the shapes can't say
  const events = v.events as ReplayEvent[]
  const ids = new Set<string>()
  const requested = new Set<number>()
  const asked = new Set<string>()
  const ran = new Set<string>()
  events.forEach((e, i) => {
    const p = `events[${i}]`
    if (ids.has(e.id)) out.push(`${p}.id: "${e.id}" is used twice`)
    ids.add(e.id)
    if (e.kind === "request") requested.add(e.call)
    if (e.kind === "response") {
      if (!requested.has(e.call)) out.push(`${p}: a response to call ${e.call}, which was never requested before it`)
      for (const c of e.content) if (c.type === "tool_call") asked.add(c.id)
    }
    if (e.kind === "tool_run") {
      if (!asked.has(e.callId)) out.push(`${p}: runs tool call "${e.callId}", which the model never made`)
      ran.add(e.callId)
    }
    if (e.kind === "tool_result" && !ran.has(e.callId)) out.push(`${p}: a result for "${e.callId}" before it was run`)
  })
  return out
}

/** A recording, checked. Throws with every problem listed. */
export function parseRecording(v: unknown): ReplayRecording {
  const problems = checkRecording(v)
  if (problems.length) throw new Error(`not a ${REPLAY_FORMAT} recording:\n  ${problems.join("\n  ")}`)
  return v as ReplayRecording
}
