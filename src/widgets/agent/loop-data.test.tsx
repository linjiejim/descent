/**
 * The lesson's real recordings (public/data/agent): they check as descent.replay/1, the run is what the loop says it
 * is (each request = the one before + the model's output + the tool results, nothing else changed), and every
 * sentence of src/content/agent/loop.mdx that is written by hand rather than rendered from the files still holds.
 * Re-record, and these tests say which sentence has to change.
 */
import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Replay, type ReplayRecording } from "@/lab"
import { LOOP_FILES, inputs, loopStats, requests, responses, toLoopData } from "./loop-data"

afterEach(cleanup)

const read = (url: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", url), "utf8"))
const data = toLoopData({ tools: read(LOOP_FILES.tools), none: read(LOOP_FILES.none), limit: read(LOOP_FILES.limit), toolsRaw: read(LOOP_FILES.toolsRaw) })
const recs: ReplayRecording[] = [data.tools, data.none, data.limit]
const raws = ["tools", "none", "limit"].map((v) => read(`/data/agent/refund-${v}.raw.json`))
const calls = (r: ReplayRecording) => responses(r).flatMap((e) => e.content.flatMap((p) => (p.type === "tool_call" ? [p] : [])))

describe("agent/loop recordings", () => {
  it("are real recordings of the same task, one per variant", () => {
    expect(recs.map((r) => r.variant.id)).toEqual(["tools", "none", "limit"])
    expect(new Set(recs.map((r) => r.task)).size).toBe(1)
    for (const r of recs) {
      expect(r.meta.fixture).toBeUndefined()
      expect(r.meta.model).toBe("deepseek-flash")
    }
  })

  it("each request is the one before plus the model's output and the tool results, every other field unchanged (facts D6)", () => {
    for (const raw of raws) {
      const cs = raw.run.calls
      for (let k = 1; k < cs.length; k++) {
        const p = cs[k - 1].request
        const q = cs[k].request
        const { messages: pm, ...pRest } = p
        const { messages: qm, ...qRest } = q
        expect(qRest).toEqual(pRest)
        expect(qm.slice(0, pm.length)).toEqual(pm)
        const added = qm.slice(pm.length)
        const out = cs[k - 1].response.choices[0].message
        expect(added[0]).toEqual(out)
        const runs = raw.run.toolRuns.filter((t: any) => t.afterCall === k)
        expect(added.slice(1)).toEqual(runs.map((t: any) => ({ role: "tool", tool_call_id: t.id, content: t.output })))
        expect(out.tool_calls.map((c: any) => c.id)).toEqual(runs.map((t: any) => t.id))
      }
    }
  })
})

describe("what loop.mdx says by hand", () => {
  it("the coupon code of call 2 came from call 1's tool result: not in the question, not in any tool definition", () => {
    const [first, second] = calls(data.tools)
    expect(first.name).toBe("get_order")
    expect(second.name).toBe("get_coupon")
    const code = String((second.input as { code: string }).code)
    const req1 = requests(data.tools)[0]
    expect(data.tools.task).not.toContain(code)
    expect(JSON.stringify(req1.tools)).not.toContain(code)
    expect(JSON.stringify(req1.raw)).not.toContain(code)
    const result1 = data.tools.events.find((e) => e.kind === "tool_result")
    expect(result1?.kind === "tool_result" && result1.output).toContain(code)
  })

  it("the model asks for calculate with an expression and the program computes it; the answer carries that result", () => {
    const calc = calls(data.tools).find((c) => c.name === "calculate")!
    expect(typeof (calc.input as { expression: unknown }).expression).toBe("string")
    const result = Number(loopStats(data).calcResult)
    expect(loopStats(data).finalAnswer).toContain(result.toFixed(2))
    expect(calls(data.tools).map((c) => c.name)).toEqual(["get_order", "get_coupon", "calculate"])
  })

  it("the model's outputs are text, a tool call, or both (and the replay ends with a text answer)", () => {
    const kinds = responses(data.tools).map((e) => [...new Set(e.content.map((p) => p.type))].sort().join("+"))
    expect(kinds).toContain("text+tool_call")
    expect(kinds.at(-1)).toBe("text")
  })

  it("no tools: one call, no tool definitions sent, a text answer", () => {
    expect(requests(data.none)).toHaveLength(1)
    expect(requests(data.none)[0].tools).toBeUndefined()
    expect(responses(data.none)[0].content.every((p) => p.type === "text")).toBe(true)
  })

  it("at most 2 calls: the program stops with a tool call the model asked for that never ran", () => {
    const last = responses(data.limit).at(-1)!
    const asked = last.content.flatMap((p) => (p.type === "tool_call" ? [p.id] : []))
    expect(asked.length).toBeGreaterThan(0)
    expect(data.limit.events.some((e) => e.kind === "tool_run" && asked.includes(e.callId))).toBe(false)
    expect(raws[2].run.stoppedBy).toBe("limit")
  })

  it("every call's input is larger than the one before", () => {
    const ins = inputs(data.tools)
    for (let k = 1; k < ins.length; k++) expect(ins[k]).toBeGreaterThan(ins[k - 1])
  })

  it("the same extra tokens show up with any one tool alone and with all three (facts D5)", () => {
    const s = loopStats(data)
    expect(s.extraOne).toBe(s.extraAll)
    expect(Number(s.extraAll)).toBeGreaterThan(0)
  })

  it("renders every stat without broken text", () => {
    for (const [k, v] of Object.entries(loopStats(data))) expect(v, k).not.toMatch(/NaN|undefined|^—$|^$/)
  })
})

describe("the replay of these recordings", () => {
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
