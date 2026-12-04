/**
 * The recording pipeline (loop → raw log → token counts → descent.replay/1) against a FAKE MODEL: a test double
 * that answers with canned provider-shaped responses. Nothing here is a recording and nothing is written to public/.
 */
import { describe, expect, it } from "vitest"
import { checkRecording } from "../../../src/lab/replay-format.ts"
import { toReplay, type RawRecording } from "./convert.ts"
import { runAgent, type RunLog } from "./loop.ts"
import { assertNoSecret } from "./record.ts"
import { countItems } from "./tokens.ts"
import { evaluate, runTool, TOOLS } from "./toy-tools.ts"
import { SYSTEM, TASK, VARIANTS } from "./variants.ts"
import { anthropic, openai, type Settings, type Wire } from "./wires.ts"

const SETTINGS: Settings = { model: "fake-model", maxTokens: 256, temperature: 0 }

/** The fake model's script: what it "asks for" on each call, then a final text. Input tokens = 10 × body length / 100. */
const PLAN = [
  { name: "get_order", input: { order_id: "DD-20481" } },
  { name: "get_coupon", input: { code: "MAN300-40" } },
  { name: "calculate", input: { expression: "128 - 40 * 128 / 450" } },
]
const FINAL = "（假模型的固定回答）应退 116.62 元。"

const fakeInput = (body: unknown) => Math.round(JSON.stringify(body).length / 10)

function fakeOpenAI(withTools: boolean) {
  let n = 0
  return async (body: Record<string, unknown>) => {
    const step = n++
    const usage = { prompt_tokens: fakeInput(body), completion_tokens: 20, total_tokens: 0 }
    if (withTools && body.tools && step < PLAN.length) {
      const p = PLAN[step]
      return { model: "fake-model", choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: "", tool_calls: [{ id: `call_${step}`, type: "function", function: { name: p.name, arguments: JSON.stringify(p.input) } }] } }], usage }
    }
    return { model: "fake-model", choices: [{ finish_reason: "stop", message: { role: "assistant", content: FINAL } }], usage }
  }
}

function fakeAnthropic() {
  let n = 0
  return async (body: Record<string, unknown>) => {
    const step = n++
    const usage = { input_tokens: fakeInput(body), output_tokens: 20, cache_read_input_tokens: 0 }
    if (step < PLAN.length)
      return { model: "fake-model", stop_reason: "tool_use", content: [{ type: "tool_use", id: `toolu_${step}`, name: PLAN[step].name, input: PLAN[step].input }], usage }
    return { model: "fake-model", stop_reason: "end_turn", content: [{ type: "text", text: FINAL }], usage }
  }
}

const run = (wire: Wire, callModel: (b: Record<string, unknown>) => Promise<unknown>, variant = VARIANTS[0]) =>
  runAgent({ wire, settings: SETTINGS, callModel, system: SYSTEM, task: TASK, tools: variant.tools, maxCalls: variant.maxCalls })

const rawOf = (wire: Wire, log: RunLog, variant = VARIANTS[0]): RawRecording => ({
  about: "test",
  format: wire.format,
  endpoint: wire.path,
  recordedAt: "2026-12-05",
  variant: { id: variant.id, label: variant.label, description: variant.description, maxCalls: variant.maxCalls },
  settings: SETTINGS,
  contextWindow: 100000,
  run: log,
  tokenCounts: null,
})

describe("toy tools", () => {
  it("calculates without eval, and refuses what isn't arithmetic", () => {
    expect(evaluate("128 - 40 * 128 / 450")).toBeCloseTo(116.6222, 4)
    expect(evaluate("(3 × 128 + 66) ÷ 2")).toBe(225)
    expect(evaluate("-(2+3)*.5")).toBe(-2.5)
    expect(() => evaluate("process.exit()")).toThrow()
    expect(() => evaluate("1/0")).toThrow(/除数是 0/)
    expect(runTool("calculate", { expression: "128 - 40 * 128 / 450" })).toEqual({ output: '{"expression":"128 - 40 * 128 / 450","result":116.622222}' })
  })

  it("looks up the made-up order and coupon, and says so when there is none", () => {
    expect(JSON.parse(runTool("get_order", { order_id: "DD-20481" }).output).paid).toBe(410)
    expect(runTool("get_order", { order_id: "DD-1" })).toEqual({ output: "没有找到订单 DD-1", isError: true })
    expect(runTool("get_coupon", { code: "MAN300-40" }).isError).toBeUndefined()
    expect(runTool("send_money", {}).isError).toBe(true)
  })
})

describe("the loop (fake model)", () => {
  it("sends the whole conversation every time, runs the tools itself, stops when the model stops asking", async () => {
    const log = await run(openai, fakeOpenAI(true))
    expect(log.stoppedBy).toBe("model")
    expect(log.calls).toHaveLength(4)
    expect(log.toolRuns.map((t) => t.name)).toEqual(["get_order", "get_coupon", "calculate"])
    // each request = system + the previous request's messages + the model's output + the tool result
    const lengths = log.calls.map((c) => (c.request.messages as unknown[]).length)
    expect(lengths).toEqual([2, 4, 6, 8])
    for (let k = 1; k < 4; k++) expect((log.calls[k].request.messages as unknown[]).slice(0, lengths[k - 1])).toEqual(log.calls[k - 1].request.messages)
    // the model's output goes back unchanged
    expect((log.calls[1].request.messages as unknown[])[2]).toEqual((log.calls[0].response as any).choices[0].message)
    expect((log.calls[1].request.messages as any[])[3]).toEqual({ role: "tool", tool_call_id: "call_0", content: runTool("get_order", PLAN[0].input).output })
  })

  it("keeps each logged request as it was sent (later pushes don't change it)", async () => {
    const log = await run(anthropic, fakeAnthropic())
    expect((log.calls[0].request.messages as unknown[]).length).toBe(1)
    expect(log.calls[0].request.system).toBe(SYSTEM)
    expect((log.calls[1].request.messages as any[])[2].content[0]).toMatchObject({ type: "tool_result", tool_use_id: "toolu_0" })
  })

  it("stops at the program's limit without running the last tool call", async () => {
    const limit = VARIANTS.find((v) => v.id === "limit")!
    const log = await run(openai, fakeOpenAI(true), limit)
    expect(log.stoppedBy).toBe("limit")
    expect(log.calls).toHaveLength(2)
    expect(log.toolRuns).toHaveLength(1)
  })

  it("sends no tools at all in the no-tools variant", async () => {
    const none = VARIANTS.find((v) => v.id === "none")!
    const log = await run(openai, fakeOpenAI(true), none)
    expect(log.calls).toHaveLength(1)
    expect(log.calls[0].request).not.toHaveProperty("tools")
  })
})

describe("conversion", () => {
  for (const wire of [openai, anthropic]) {
    it(`${wire.format}: gives a valid descent.replay/1 whose request raw is the body sent`, async () => {
      const log = await run(wire, wire === openai ? fakeOpenAI(true) : fakeAnthropic())
      const rec = toReplay(rawOf(wire, log), TASK)
      expect(checkRecording(rec)).toEqual([])
      expect(rec.events.map((e) => e.kind).join(" ")).toBe(
        "request response tool_run tool_result request response tool_run tool_result request response tool_run tool_result request response",
      )
      const req4 = rec.events[12]
      expect(req4.kind === "request" && req4.raw).toEqual(log.calls[3].request)
      expect(req4.kind === "request" && req4.messages.map((m) => m.role)).toEqual(["user", "assistant", "tool", "assistant", "tool", "assistant", "tool"])
      const last = rec.events[13]
      expect(last.kind === "response" && last.content).toEqual([{ type: "text", text: FINAL }])
      expect(rec.meta.model).toBe("fake-model")
    })
  }
})

describe("token counts", () => {
  it("splits each call's real increase into the model output and the tool result, and measures the first call's items", async () => {
    const log = await run(openai, fakeOpenAI(true))
    const tc = await countItems(log, {
      system: SYSTEM,
      tools: TOOLS,
      tinyMessage: openai.userMessage("。"),
      bodyFor: (p) => openai.requestBody(p.system, p.messages, p.tools, { ...SETTINGS, maxTokens: 1 }),
      conversationOf: (req) => (req.messages as { role: string }[]).filter((m) => m.role !== "system"),
      measure: async (body) => fakeInput(body),
      inputOf: (res: any) => res.usage.prompt_tokens,
      outputOf: (res: any) => res.usage.completion_tokens,
    })
    expect(tc.messages).toHaveLength(7)
    expect(tc.measurements.map((m) => m.what)).toEqual(["只有第一条消息", "只有一条「。」", "系统提示 + 第一条消息", "去掉工具 get_order", "去掉工具 get_coupon", "去掉工具 calculate", "只带工具 get_order", "只带工具 get_coupon", "只带工具 calculate"])
    expect(Object.keys(tc.tools!)).toEqual(["get_order", "get_coupon", "calculate"])
    // what calls 2…4 added is exactly the sum of the items between them
    const input = (k: number) => (log.calls[k].response as any).usage.prompt_tokens
    for (let k = 1; k < 4; k++) expect(tc.messages[2 * k - 1]! + tc.messages[2 * k]!).toBe(input(k) - input(k - 1))
    expect(tc.messages[1]).toBe(20)
  })
})

describe("secrets", () => {
  it("refuses to write text that contains the key", () => {
    expect(() => assertNoSecret('{"a":"xx-test-0123456789"}', "test-0123456789")).toThrow(/contains the API key/)
    expect(() => assertNoSecret("{}", "test-0123456789")).not.toThrow()
    expect(() => assertNoSecret("{}", "")).toThrow()
  })
})
