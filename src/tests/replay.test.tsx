/**
 * The replay format check and <Replay>, against the hand-written fixture in src/tests/fixtures (not a real recording).
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { Replay, checkRecording, parseRecording, useRecordings } from "@/lab"
import { FIXTURE_RECORDINGS, withTools, withoutTools } from "./fixtures/replay.fixture"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

describe("checkRecording", () => {
  it("accepts the fixtures", () => {
    for (const r of FIXTURE_RECORDINGS) expect(checkRecording(clone(r))).toEqual([])
  })

  it("names what is wrong and where", () => {
    const bad = clone(withTools) as unknown as Record<string, any>
    bad.format = "other"
    bad.meta.recordedAt = "05/12/2026"
    bad.events[1].usage.input = -3
    bad.events[2].kind = "thinking"
    expect(checkRecording(bad)).toEqual([
      'format: expected "descent.replay/1"',
      "meta.recordedAt: expected YYYY-MM-DD",
      "events[1].usage.input: expected a whole number ≥ 0",
      'events[2].kind: expected "request", "response", "tool_run" or "tool_result"',
    ])
    expect(checkRecording(null)).toEqual(["recording: expected an object"])
  })

  it("checks the order of a run: responses after requests, tool runs after the model asked", () => {
    const r = clone(withTools) as unknown as { events: Record<string, unknown>[] }
    const e = r.events
    r.events = [e[1], e[0], { ...e[2], callId: "call_x" }, e[3], { ...e[2], id: "e1" }]
    expect(checkRecording(r)).toEqual([
      "events[0]: a response to call 1, which was never requested before it",
      'events[2]: runs tool call "call_x", which the model never made',
      'events[3]: a result for "call_1" before it was run',
      'events[4].id: "e1" is used twice',
    ])
    expect(() => parseRecording(r)).toThrow(/not a descent.replay\/1 recording/)
  })
})

describe("<Replay>", () => {
  it("steps through the run, keeps model output and program apart, and shows what the model saw", () => {
    render(<Replay recordings={FIXTURE_RECORDINGS} />)
    const events = screen.getByRole("list", { name: "事件" })
    expect(within(events).getAllByRole("listitem")).toHaveLength(1)
    expect(screen.getByText("第 1 次调用：程序发出去的全部内容")).toBeTruthy()
    expect(screen.getByText("手写的测试夹具，不是真实记录。")).toBeTruthy()
    // call 1: system 24 + tool 86 + user 12 = 122 counted, 131 billed
    expect(screen.getByText("131 tokens / 20 万（不到 0.1%）")).toBeTruthy()
    expect(screen.getByText("9 tokens")).toBeTruthy()

    const next = screen.getByRole("button", { name: /下一步/ })
    fireEvent.click(next)
    const rows = within(events).getAllByRole("listitem")
    expect(rows.map((r) => r.getAttribute("data-actor"))).toEqual(["program", "model"])
    expect(within(rows[1]).getByText("模型输出")).toBeTruthy()
    expect(within(rows[1]).getByText("要求调用 get_weather")).toBeTruthy()

    fireEvent.click(next)
    fireEvent.click(next)
    fireEvent.click(next)
    // the second call: the earlier output and the tool result are back in the context, marked new
    expect(screen.getByText("第 2 次调用：程序发出去的全部内容")).toBeTruthy()
    expect(screen.getAllByText("新加")).toHaveLength(2)
    expect(screen.getByText("模型上一轮的输出（程序原样放回）")).toBeTruthy()

    fireEvent.keyDown(screen.getByRole("group", { name: "记录回放" }), { key: "ArrowLeft" })
    expect(screen.getByText("第 4 / 6 步")).toBeTruthy()
    fireEvent.keyDown(screen.getByRole("group", { name: "记录回放" }), { key: "End" })
    expect(screen.getByText("第 6 / 6 步")).toBeTruthy()
    expect((next as HTMLButtonElement).disabled).toBe(true)
  })

  it("opens any line to its raw JSON", () => {
    render(<Replay recordings={[withTools]} />)
    fireEvent.click(screen.getByRole("button", { name: "原始 JSON：用户" }))
    expect(screen.getByText(/"role": "user"/)).toBeTruthy()
    fireEvent.keyDown(screen.getByRole("group", { name: "记录回放" }), { key: "End" })
    // the current event shows the provider's raw body when the recording kept one
    fireEvent.click(screen.getByRole("button", { name: /原始 JSON：输出回答/ }))
    expect(screen.getByText(/a provider's response body/)).toBeTruthy()
  })

  it("switches variants and starts the new one from its beginning", () => {
    render(<Replay recordings={FIXTURE_RECORDINGS} />)
    fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    fireEvent.click(screen.getByRole("button", { name: "没工具" }))
    expect(screen.getByRole("button", { name: "没工具" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByText("第 1 / 2 步")).toBeTruthy()
    expect(screen.getByText(withoutTools.variant.description!)).toBeTruthy()
  })
})

describe("useRecordings", () => {
  function Probe({ urls }: { urls: string[] }) {
    const s = useRecordings(urls)
    return <p>{s.status === "ready" ? s.recordings.map((r) => r.variant.id).join(",") : s.status === "error" ? s.error : "loading"}</p>
  }

  it("loads and checks recordings in order, and reports a bad one", async () => {
    const files: Record<string, unknown> = { "/a.json": withTools, "/b.json": withoutTools, "/bad.json": { format: "x" } }
    vi.stubGlobal("fetch", async (u: string) => ({ ok: u in files, status: 404, json: async () => clone(files[u]) }))
    render(<Probe urls={["/b.json", "/a.json"]} />)
    await waitFor(() => expect(screen.getByText("no-tools,tools")).toBeTruthy())
    cleanup()
    render(<Probe urls={["/bad.json"]} />)
    await waitFor(() => expect(screen.getByText(/not a descent.replay\/1 recording/)).toBeTruthy())
    cleanup()
    render(<Probe urls={["/missing.json"]} />)
    await waitFor(() => expect(screen.getByText("/missing.json: 404")).toBeTruthy())
  })
})
