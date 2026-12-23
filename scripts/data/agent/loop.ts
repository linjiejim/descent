/*
 * The agent loop the recordings come from. This is the whole "agent": a model call in a loop, with a program
 * around it that runs the tools the model asks for and sends everything back. The lesson shows the region below.
 *
 * `callModel` is one HTTP request to the model (record.ts passes the real one; the tests pass a stand-in).
 * Everything sent and received is appended to `log`, unedited.
 */
import { runTool, type ToolDef } from "./toy-tools.ts"
import type { Settings, ToolCall, ToolResult, Wire } from "./wires.ts"

export interface CallLog {
  call: number
  /** Milliseconds since the run started. */
  sentAt: number
  receivedAt: number
  request: Record<string, unknown>
  response: unknown
}

export interface ToolRunLog {
  /** The model call whose output asked for this tool. */
  afterCall: number
  id: string
  name: string
  input: unknown
  output: string
  isError?: boolean
  startedAt: number
  durationMs: number
}

export interface RunLog {
  calls: CallLog[]
  toolRuns: ToolRunLog[]
  /** "model": the model stopped asking for tools. "limit": the program stopped it at maxCalls. */
  stoppedBy: "model" | "limit"
}

export interface RunOptions {
  wire: Wire
  settings: Settings
  callModel: (body: Record<string, unknown>) => Promise<unknown>
  system: string
  task: string
  /** Leave out to send no tools at all. */
  tools?: ToolDef[]
  maxCalls: number
  /** What runs a tool call; the refund task's toy tools unless a lesson brings its own (suite.ts). */
  run?: typeof runTool
}

export async function runAgent({ wire, settings, callModel, system, task, tools, maxCalls, run = runTool }: RunOptions): Promise<RunLog> {
  const t0 = performance.now()
  const now = () => Math.round(performance.now() - t0)
  const log: RunLog = { calls: [], toolRuns: [], stoppedBy: "model" }

  /** One call to the model, logged as sent (a copy: the conversation keeps growing afterwards) and as received. */
  const send = async (call: number, body: Record<string, unknown>) => {
    const request = structuredClone(body)
    const sentAt = now()
    const response = await callModel(request)
    log.calls.push({ call, sentAt, receivedAt: now(), request, response })
    return response
  }
  /** Run one tool the model asked for, logged. */
  const execute = (call: number, tc: ToolCall): ToolResult => {
    const startedAt = now()
    const { output, isError } = run(tc.name, tc.input)
    log.toolRuns.push({ afterCall: call, ...tc, output, isError, startedAt, durationMs: now() - startedAt })
    return { id: tc.id, output, isError }
  }

  // #region loop
  const messages = [wire.userMessage(task)] // 到目前为止的对话
  for (let call = 1; ; call++) {
    // 1. 把全部内容发给模型：系统提示、工具定义、到目前为止的整段对话
    const response = await send(call, wire.requestBody(system, messages, tools, settings))

    // 2. 模型的输出原样放回对话
    const reply = wire.readReply(response)
    messages.push(reply.message)

    // 3. 模型没要工具（通常是给出了回答），循环结束
    if (reply.toolCalls.length === 0) break
    //    或者程序自己叫停：调用次数到了上限
    if (call >= maxCalls) {
      log.stoppedBy = "limit"
      break
    }

    // 4. 由程序（不是模型）执行模型要的每个工具，把结果放回对话
    const results = reply.toolCalls.map((tc) => execute(call, tc))
    messages.push(...wire.toolResults(results))
  }
  // #endregion
  return log
}
