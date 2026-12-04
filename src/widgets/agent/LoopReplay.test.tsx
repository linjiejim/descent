/**
 * The lesson's real recordings (public/data/agent): they check as descent.replay/1, and the replay can be stepped
 * from start to end in every variant without broken text.
 */
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Replay, parseRecording, type ReplayRecording } from "@/lab"
import { LOOP_RECORDINGS } from "./LoopReplay"

afterEach(cleanup)

const load = (url: string): ReplayRecording => parseRecording(JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", url), "utf8")))

describe("agent/loop recordings", () => {
  const recs = LOOP_RECORDINGS.map(load)

  it("are real recordings of the same task, one per variant", () => {
    expect(recs.map((r) => r.variant.id)).toEqual(["tools", "none", "limit"])
    expect(new Set(recs.map((r) => r.task)).size).toBe(1)
    for (const r of recs) {
      expect(r.meta.fixture).toBeUndefined()
      expect(r.meta.model).toBe("deepseek-flash")
    }
  })

  it("end the way the lesson says: an answer, an answer without tools, a tool call cut off by the program", () => {
    const last = (r: ReplayRecording) => r.events[r.events.length - 1]
    const [tools, none, limit] = recs
    const end = last(tools)
    expect(end.kind === "response" && end.content.some((c) => c.type === "text" && c.text.includes("116.62"))).toBe(true)
    expect(none.events.map((e) => e.kind)).toEqual(["request", "response"])
    expect(none.events[0].kind === "request" && none.events[0].tools).toBeUndefined()
    const l = last(limit)
    expect(l.kind === "response" && l.content.some((c) => c.type === "tool_call")).toBe(true)
    expect(limit.events.filter((e) => e.kind === "request")).toHaveLength(2)
  })

  it("hold the numbers the lesson text quotes (src/content/agent/loop.mdx)", () => {
    const [tools, none] = recs
    const inputs = (r: ReplayRecording) => r.events.flatMap((e) => (e.kind === "response" ? [e.usage.input] : []))
    expect(inputs(tools)).toEqual([514, 675, 789, 866])
    expect(inputs(none)).toEqual([47])
    const first = tools.events[0]
    expect(first.kind === "request" && first.tools!.map((t) => t.tokens)).toEqual([91, 79, 86])
    expect(514 - 47 - (91 + 79 + 86)).toBe(211)
    const answer = none.events[1]
    expect(answer.kind === "response" && answer.content).toEqual([{ type: "text", text: "请提供订单 DD-20481 的详情，我这边看不到订单信息，无法计算退款金额。" }])
    const calc = tools.events.find((e) => e.kind === "tool_result" && e.output.includes("116.622222"))
    expect(calc).toBeTruthy()
  })

  it("steps through every variant to the end without broken text", () => {
    render(<Replay recordings={recs} />)
    for (const r of recs) {
      fireEvent.click(screen.getByRole("button", { name: r.variant.label }))
      for (let i = 1; i < r.events.length; i++) fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
      expect(screen.getByText(`第 ${r.events.length} / ${r.events.length} 步`)).toBeTruthy()
      expect(document.body.textContent).not.toMatch(/NaN|undefined|\[object Object\]/)
    }
  })
})
