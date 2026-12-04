/*
 * TEST FIXTURE, HAND-WRITTEN. Not a real recording: no model produced any of this text, and the token counts are
 * made up to be plausible. It exists to test <Replay> and the format check, and the /dev/lab demo shows it under
 * a fixture warning. It must never go under public/ or into a lesson; real recordings come from a recording
 * script in scripts/data/<chapter>/.
 */
import { REPLAY_FORMAT, type ReplayRecording } from "@/lab/replay-format"

const meta = {
  model: "fixture-model",
  recordedAt: "2026-12-05",
  script: "src/tests/fixtures/replay.fixture.ts",
  contextWindow: 200000,
  tokenCounting: "手写的数字，没有数过",
  fixture: true,
} as const

const task = "查一下上海明天要不要带伞"
const system = { text: "你是一个助手。需要实时信息时调用工具，不要编造。", tokens: 24 }
const ask = { role: "user" as const, content: [{ type: "text" as const, text: "上海明天要带伞吗？" }], tokens: 12 }
const weatherTool = {
  name: "get_weather",
  description: "查询某个城市某一天的天气预报，返回天气、降水概率和气温。",
  inputSchema: { type: "object", properties: { city: { type: "string" }, date: { type: "string" } }, required: ["city", "date"] },
  tokens: 86,
}

export const withTools: ReplayRecording = {
  format: REPLAY_FORMAT,
  task,
  variant: { id: "tools", label: "有工具", description: "程序给模型一个查天气的工具。" },
  meta,
  events: [
    { id: "e1", kind: "request", call: 1, system, tools: [weatherTool], messages: [ask], params: { max_tokens: 512 } },
    {
      id: "e2",
      kind: "response",
      call: 1,
      content: [
        { type: "text", text: "我查一下明天上海的天气。" },
        { type: "tool_call", id: "call_1", name: "get_weather", input: { city: "上海", date: "明天" } },
      ],
      stopReason: "tool_use",
      usage: { input: 131, output: 38 },
    },
    { id: "e3", kind: "tool_run", callId: "call_1", name: "get_weather", input: { city: "上海", date: "明天" }, durationMs: 412 },
    { id: "e4", kind: "tool_result", callId: "call_1", output: '{"weather":"小雨","rain_chance":0.8,"high":12,"low":7}' },
    {
      id: "e5",
      kind: "request",
      call: 2,
      system,
      tools: [weatherTool],
      messages: [
        ask,
        {
          role: "assistant",
          content: [
            { type: "text", text: "我查一下明天上海的天气。" },
            { type: "tool_call", id: "call_1", name: "get_weather", input: { city: "上海", date: "明天" } },
          ],
          tokens: 38,
        },
        { role: "tool", content: [{ type: "tool_result", callId: "call_1", output: '{"weather":"小雨","rain_chance":0.8,"high":12,"low":7}' }], tokens: 31 },
      ],
      params: { max_tokens: 512 },
    },
    {
      id: "e6",
      kind: "response",
      call: 2,
      content: [{ type: "text", text: "要带。预报明天小雨，降水概率 80%，气温 7 到 12 度。" }],
      stopReason: "end_turn",
      usage: { input: 207, output: 29, cachedInput: 120 },
      raw: { note: "a provider's response body would sit here, unedited" },
    },
  ],
}

export const withoutTools: ReplayRecording = {
  format: REPLAY_FORMAT,
  task,
  variant: { id: "no-tools", label: "没工具", description: "同一个问题，程序不给工具。" },
  meta,
  events: [
    { id: "e1", kind: "request", call: 1, system, messages: [ask] },
    {
      id: "e2",
      kind: "response",
      call: 1,
      content: [{ type: "text", text: "我拿不到实时天气，没法确定明天会不会下雨。建议出门前看一下天气预报。" }],
      stopReason: "end_turn",
      usage: { input: 43, output: 34 },
    },
  ],
}

export const FIXTURE_RECORDINGS = [withTools, withoutTools]
