/*
 * Per-item token counts for the replay ("the system prompt takes about N tokens, this tool result about M").
 *
 * Every call's input total is the number the API reported, unchanged; the replay's usage bar shows it. The items:
 *
 *   model output k + tool results k   input(call k+1) − input(call k): exactly what call k+1 added. A real number.
 *       split as: model output k ≈ the output tokens the API reported for call k (it was generated once and is
 *       sent back as is; framing may differ by a few tokens), tool results k = the rest. The split is an estimate.
 *   system prompt, each tool, the first message: measured with extra requests that differ by one item, and reading
 *       the input tokens the API reports for each (`measure`): system = input(system + first message) −
 *       input(first message); a tool = input(all tools) − input(all tools but this one); the first message =
 *       input(first message) − input(a message holding only "。") + 1 (the "。" is about one token). Real reported
 *       numbers, but the item = their difference, so framing shared between items lands in whatever is left over.
 *
 * What is left over (input(call 1) − the items) is the part we cannot attribute to any item we sent. Its cause is
 * whatever the provider does with a request; the lesson only states its size.
 *
 * `measure` is one request whose input tokens are read back: for the anthropic format the free count_tokens
 * endpoint; for the openai format a real request with max_tokens 1 (the output is thrown away, the body and the
 * reported number are kept in the raw file).
 */
import type { RunLog } from "./loop.ts"
import type { ToolDef } from "./toy-tools.ts"

export interface Measurement {
  what: string
  body: Record<string, unknown>
  inputTokens: number
}

export interface TokenCounts {
  method: string
  system?: number
  tools?: Record<string, number>
  /** By position among the conversation messages (the system prompt is not one of them). */
  messages: (number | null)[]
  /** Input of system prompt + first message with only this one tool (measured). */
  oneToolInput?: Record<string, number>
  /** Input of system prompt + first message, no tools (measured). */
  noToolInput?: number
  /** The extra requests made to measure the first call's items. */
  measurements: Measurement[]
}

export const COUNT_METHOD =
  "每次调用的输入总数是接口报的真实值。之后每次调用比上一次多出的输入 token，是接口报的两个真实数之差，正好是中间新加的模型输出和工具结果；两者之间怎么拆是估算：模型输出按接口报的那次输出 token 数算，其余归工具结果。第一次调用里的系统提示、每个工具定义、第一条消息，是只差一项的额外请求各自报的真实输入数之差（真实数之差，不是估算；但共用的格式开销会落进剩下的部分。第一条消息还扣掉了一条只有「。」的消息的数再加 1，这个加 1 是估算）。总数减去各项之和，是没法归到任何一项上的部分。"

/** Build a measurement body: the same request shape, without one item or another. */
export type BodyFor = (p: { system?: string; tools?: ToolDef[]; messages: unknown[] }) => Record<string, unknown>

export async function countItems(
  run: RunLog,
  opts: {
    system: string
    tools?: ToolDef[]
    tinyMessage: unknown
    bodyFor: BodyFor
    /** The conversation in a request body, without the system prompt. */
    conversationOf: (request: Record<string, unknown>) => unknown[]
    measure: (body: Record<string, unknown>) => Promise<number>
    inputOf: (response: unknown) => number
    outputOf: (response: unknown) => number
  },
): Promise<TokenCounts> {
  const { system, tools, tinyMessage, bodyFor, conversationOf, measure, inputOf, outputOf } = opts
  const measurements: Measurement[] = []
  const m = async (what: string, p: Parameters<BodyFor>[0]) => {
    const body = bodyFor(p)
    const inputTokens = await measure(body)
    measurements.push({ what, body, inputTokens })
    return inputTokens
  }

  const sizes = run.calls.map((c) => conversationOf(c.request).length)
  const conversation = conversationOf(run.calls[run.calls.length - 1].request)
  const firstMessage = conversation[0]
  const messages: (number | null)[] = conversation.map(() => null)
  const onlyFirst = await m("只有第一条消息", { messages: [firstMessage] })
  const tiny = await m("只有一条「。」", { messages: [tinyMessage] })
  const withSystem = await m("系统提示 + 第一条消息", { system, messages: [firstMessage] })
  messages[0] = Math.max(0, onlyFirst - tiny + 1)
  const out: TokenCounts = { method: COUNT_METHOD, system: Math.max(0, withSystem - onlyFirst), messages, measurements }

  if (tools?.length) {
    // all tools + system + first message is exactly call 1's request: its reported input is real, no measuring needed
    const all = inputOf(run.calls[0].response)
    out.tools = {}
    for (const t of tools) {
      const rest = tools.filter((x) => x !== t)
      const without = await m(`去掉工具 ${t.name}`, { system, ...(rest.length && { tools: rest }), messages: [firstMessage] })
      out.tools[t.name] = Math.max(0, all - without)
    }
    // and each tool alone: does the part no single definition accounts for appear with any one tool?
    out.oneToolInput = {}
    for (const t of tools) out.oneToolInput[t.name] = await m(`只带工具 ${t.name}`, { system, tools: [t], messages: [firstMessage] })
    out.noToolInput = withSystem
  }

  // what each later call added, from the reported inputs of two real calls
  // (call k's request = call k−1's request + the model's output + one or more tool-result messages)
  for (let k = 1; k < run.calls.length; k++) {
    const added = inputOf(run.calls[k].response) - inputOf(run.calls[k - 1].response)
    const output = Math.min(outputOf(run.calls[k - 1].response), added)
    const from = sizes[k - 1]
    messages[from] = output
    // several tool-result messages (one per call, in the openai format) share the rest by length: an estimate
    const results = conversation.slice(from + 1, sizes[k])
    const lengths = results.map((r) => JSON.stringify(r).length)
    const total = lengths.reduce((a, b) => a + b, 0) || 1
    let left = added - output
    results.forEach((_, i) => {
      const share = i === results.length - 1 ? left : Math.round(((added - output) * lengths[i]) / total)
      messages[from + 1 + i] = Math.max(0, share)
      left -= share
    })
  }
  return out
}
