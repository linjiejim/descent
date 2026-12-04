/*
 * The agent loop the recordings come from. This is the whole "agent": a model call in a loop, with a program
 * around it that runs the tools the model asks for and sends everything back. The lesson shows the region below.
 *
 * `callModel` is one HTTP request to the model (record.ts passes the real one; the tests pass a stand-in).
 * Everything sent and received is appended to `log`, unedited.
 */
import { runTool, type ToolDef } from "./toy-tools.ts"
import type { Settings, Wire } from "./wires.ts"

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
}

export async function runAgent({ wire, settings, callModel, system, task, tools, maxCalls }: RunOptions): Promise<RunLog> {
  const t0 = performance.now()
  const now = () => Math.round(performance.now() - t0)
  const log: RunLog = { calls: [], toolRuns: [], stoppedBy: "model" }
  // #region loop
  const messages = [wire.userMessage(task)] // the conversation so far
  for (let call = 1; ; call++) {
    // 1. send the model everything: system prompt, tool definitions, the whole conversation
    const request = structuredClone(wire.requestBody(system, messages, tools, settings))
    const sentAt = now()
    const response = await callModel(request)
    log.calls.push({ call, sentAt, receivedAt: now(), request, response })

    // 2. the model's output goes back into the conversation as it is
    const reply = wire.readReply(response)
    messages.push(reply.message)

    // 3. no tool asked for: the model has answered, the loop is over
    if (reply.toolCalls.length === 0) break
    // ...or the program says enough
    if (call >= maxCalls) {
      log.stoppedBy = "limit"
      break
    }

    // 4. the program (not the model) runs each tool and puts the results back
    const results = reply.toolCalls.map((tc) => {
      const startedAt = now()
      const { output, isError } = runTool(tc.name, tc.input)
      log.toolRuns.push({ afterCall: call, ...tc, output, isError, startedAt, durationMs: now() - startedAt })
      return { id: tc.id, output, isError }
    })
    messages.push(...wire.toolResults(results))
  }
  // #endregion
  return log
}
