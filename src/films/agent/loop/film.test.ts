/**
 * Everything the agent/loop film puts on screen from a recording, and every number its narration says, checked
 * against the recordings in public/data/agent. A quote may be cut short, never reworded: each fragment must be a
 * substring of the text it came from. Re-record, and this says which line of data.ts or film.json has to change.
 */
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Replay, parseRecording, type ReplayRecording, type ResponseEvent, type ToolResultEvent } from "@/lab"
import { REC, ROWS } from "./data"
import { film } from "./Film"
import script from "./film.json"

afterEach(cleanup)

const read = (name: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/agent", name), "utf8"))
const tools = parseRecording(read("refund-tools.json"))
const none = parseRecording(read("refund-none.json"))
const limit = parseRecording(read("refund-limit.json"))
const toolsRaw = read("refund-tools.raw.json")

const responses = (r: ReplayRecording) => r.events.filter((e): e is ResponseEvent => e.kind === "response")
const results = (r: ReplayRecording) => r.events.filter((e): e is ToolResultEvent => e.kind === "tool_result")
const text = (e: ResponseEvent) => e.content.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n")
const toolCalls = (e: ResponseEvent) => e.content.flatMap((p) => (p.type === "tool_call" ? [p] : []))
const narration = (id: string) => {
  const line = script.lines.find((l) => l.id === id)
  if (!line) throw new Error(`film.json has no line "${id}"`)
  return line as { text: string; caption?: string }
}

describe("what the film quotes from the recordings (data.ts)", () => {
  it("the question, the system prompt and the tool definitions", () => {
    expect(tools.task).toBe(REC.task.join(""))
    const req = tools.events.find((e) => e.kind === "request")!
    if (req.kind !== "request") throw new Error("first event is a request")
    expect(req.system?.text).toContain(REC.system)
    expect(req.tools?.map((t) => t.name)).toEqual(REC.tools.map((t) => t.name))
    REC.tools.forEach((t, i) => {
      const def = req.tools![i]
      expect(def.description.startsWith(t.use), t.name).toBe(true)
      const props = (def.inputSchema as { properties: Record<string, { description: string }> }).properties
      expect(Object.keys(props), t.name).toEqual([t.param])
      expect(props[t.param].description.startsWith(t.paramUse), t.name).toBe(true)
    })
  })

  it("without tools: one call, and the answer on screen is the model's whole answer", () => {
    expect(responses(none)).toHaveLength(REC.noTools.calls)
    expect(text(responses(none)[0])).toBe(REC.noTools.answer.join(""))
  })

  it("with tools: each call's input tokens, tool call and a fragment of its tool result", () => {
    const rs = responses(tools)
    expect(rs).toHaveLength(REC.calls.length)
    expect(rs.map((r) => r.usage.input)).toEqual(REC.calls.map((c) => c.input))
    expect(rs.map((r) => r.usage.output)).toEqual(REC.calls.map((c) => c.output))
    expect(rs.map((r) => r.usage.cachedInput)).toEqual(REC.calls.map((c) => c.cached))
    // the raw responses: cache hits + misses = the input the API reported
    const usage = toolsRaw.run.calls.map((c: { response: { usage: Record<string, number> } }) => c.response.usage)
    expect(usage.map((u: Record<string, number>) => u.prompt_cache_hit_tokens)).toEqual(REC.calls.map((c) => c.cached))
    for (const u of usage) expect(u.prompt_cache_hit_tokens + u.prompt_cache_miss_tokens).toBe(u.prompt_tokens)
    const outs = results(tools)
    REC.calls.forEach((c, i) => {
      const calls = toolCalls(rs[i])
      if (!("tool" in c)) {
        expect(calls, `call ${i + 1} asks for no tool`).toEqual([])
        return
      }
      expect(calls).toHaveLength(1)
      expect(calls[0].name).toBe(c.tool)
      expect(calls[0].input).toEqual({ [c.arg]: c.value })
      expect(outs[i].callId).toBe(calls[0].id)
      expect(outs[i].output).toContain(c.result)
    })
    expect(JSON.parse(outs[2].output).result).toBe(Number(REC.calcResult))
  })

  it("the final answer's fragments, and the amount is the calculator's result to two places", () => {
    const answer = text(responses(tools).at(-1)!)
    expect(answer).toContain(REC.answer.lead)
    expect(answer).toContain(REC.answer.amount)
    expect(answer).toContain(`${REC.answer.lead}**${REC.answer.amount}**`)
    expect(Number(REC.calcResult).toFixed(2)).toBe(REC.answer.amount.replace(" 元", ""))
  })

  it("at most 2 calls: the last call asks for the coupon lookup, which never runs", () => {
    const rs = responses(limit)
    expect(rs).toHaveLength(REC.limit.calls)
    const asked = toolCalls(rs.at(-1)!)
    expect(asked.map((c) => [c.name, c.input])).toEqual([[REC.limit.unrun.tool, { [REC.limit.unrun.arg]: REC.limit.unrun.value }]])
    expect(limit.events.some((e) => e.kind === "tool_run" && e.callId === asked[0].id)).toBe(false)
    expect(read("refund-limit.raw.json").run.stoppedBy).toBe("limit")
  })

  it("the model and the variants' names", () => {
    for (const r of [tools, none, limit]) expect(r.meta.model).toBe(REC.model)
    expect([tools, none, limit].map((r) => r.variant.label)).toEqual([...REC.variants])
  })

  it("the mini replay's rows are the replay's own rows for these recordings, in order, with the same actor", () => {
    render(createElement(Replay, { recordings: [tools, none, limit] }))
    ;(["tools", "none", "limit"] as const).forEach((v, k) => {
      fireEvent.click(screen.getByRole("button", { name: REC.variants[k] }))
      const r = [tools, none, limit][k]
      for (let i = 1; i < r.events.length; i++) fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
      const rows = [...document.querySelectorAll<HTMLElement>("li[data-actor]")]
      ROWS[v].forEach((row, i) => {
        expect(rows[i].dataset.actor, `${v} row ${i + 1}`).toBe(row.actor)
        expect(rows[i].textContent, `${v} row ${i + 1}`).toContain(row.what)
      })
      if (v !== "tools") expect(rows).toHaveLength(ROWS[v].length)
    })
  })
})

describe("the stage shows the recordings' text character for character", () => {
  it("the expression on card 3 is the recorded string: ASCII hyphen-minus and asterisk, no typographic substitutes", () => {
    const b = film.timing.beats
    const { container } = render(createElement(film.Stage, { t: b.expr + 1, b, still: false }))
    const expr = String((toolCalls(responses(tools)[2])[0].input as { expression: string }).expression)
    expect(expr).toBe("128 - 40 * 128 / 450")
    expect(container.textContent).toContain(expr)
    expect(container.textContent).not.toMatch(/[−∗×]/)
  })

  it("the first tool result on stage is a recorded excerpt without the coupon code: where the code came from is the lesson's prediction question", () => {
    const b = film.timing.beats
    expect(REC.calls[0].result).not.toContain(REC.calls[1].value)
    const { container } = render(createElement(film.Stage, { t: b.second + 1, b, still: false }))
    const row = [...container.querySelectorAll<HTMLElement>("[data-film-text]")].find((e) => e.textContent === REC.calls[0].result)
    expect(row, "the first tool result is on stage, as recorded").toBeTruthy()
    cleanup()
    // until the model's second tool call is on stage, the code is nowhere in the picture
    for (let t = b.putBack - 1; t <= b.tool2 - 0.3; t += 0.25) {
      const { container: c } = render(createElement(film.Stage, { t, b, still: false }))
      expect(c.textContent, `t = ${t}`).not.toContain(REC.calls[1].value)
      cleanup()
    }
  })
})

describe("what the narration says, against the recordings", () => {
  it("四次调用 and 第四次调用 the model asks for no tool and answers 116.62 元", () => {
    expect(responses(tools)).toHaveLength(4)
    expect(narration("answer").text).toContain("第四次调用")
    expect(narration("answer").caption).toContain("116.62 元")
    const last = responses(tools).at(-1)!
    expect(toolCalls(last)).toEqual([])
    expect(text(last)).toContain("116.62 元")
  })

  it("the second call asks to look up the coupon the order used; the third asks for the calculator with an expression", () => {
    const [c1, c2, c3] = responses(tools).map(toolCalls)
    expect(c1[0].name).toBe("get_order")
    expect(results(tools)[0].output).toContain('"coupon_code":"MAN300-40"')
    expect(c2[0].name).toBe("get_coupon")
    expect(c3[0].name).toBe("calculate")
    expect(typeof (c3[0].input as { expression: unknown }).expression).toBe("string")
  })

  it("the input lengths 512 / 673 / 787 / 864, each longer than the one before", () => {
    const caption = narration("tokens").caption!
    const said = [...caption.matchAll(/\d+/g)].map((m) => Number(m[0]))
    expect(said).toEqual(responses(tools).map((r) => r.usage.input))
    expect(toolsRaw.run.calls.map((c: { response: { usage: { prompt_tokens: number } } }) => c.response.usage.prompt_tokens)).toEqual(said)
    for (let k = 1; k < said.length; k++) expect(said[k]).toBeGreaterThan(said[k - 1])
  })

  it("上限设成两次: the program stopped just as the model asked to look up the coupon", () => {
    expect(narration("limit").caption).toContain("上限设成 2 次")
    expect(responses(limit)).toHaveLength(2)
    expect(toolCalls(responses(limit)[1])[0].name).toBe("get_coupon")
  })
})

describe("the lesson's prediction: where the coupon code of call 2 came from", () => {
  it("it first appears in call 1's tool result: not in the question, the system prompt or any tool definition", () => {
    const code = String((toolCalls(responses(tools)[1])[0].input as { code: string }).code)
    const first = toolsRaw.run.calls[0].request
    // the whole first request as sent: system prompt, question, every tool definition
    expect(JSON.stringify(first)).not.toContain(code)
    expect(tools.task).not.toContain(code)
    // the model's first output doesn't have it either; the first tool result does
    expect(JSON.stringify(toolsRaw.run.calls[0].response.choices[0].message)).not.toContain(code)
    expect(toolsRaw.run.toolRuns[0].output).toContain(code)
    // and the second request carries it only inside that tool result message
    const second = toolsRaw.run.calls[1].request.messages as { role: string; content: string | null }[]
    expect(second.filter((m) => JSON.stringify(m).includes(code)).map((m) => m.role)).toEqual(["tool"])
    // the lesson's explanation names the example in the coupon tool's definition: it is NEWUSER-5, not this code
    const couponDef = first.tools.find((t: { function: { name: string } }) => t.function.name === "get_coupon")
    expect(couponDef.function.parameters.properties.code.description).toContain("NEWUSER-5")
    expect(code).not.toBe("NEWUSER-5")
    const mdx = fs.readFileSync(path.join(process.cwd(), "src/content/agent/loop.mdx"), "utf8")
    expect(mdx).toContain("工具定义里举的例子是 NEWUSER-5")
  })
})
