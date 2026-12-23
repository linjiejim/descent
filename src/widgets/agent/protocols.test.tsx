/** agent/protocols: the three tracks keep to what the lesson says about them. */
import { describe, expect, it } from "vitest"
import { TRACKS } from "./protocols-core"

const [fc, mcp, a2a] = TRACKS
const toModel = (t: (typeof TRACKS)[number]) => t.steps.filter((s) => s.to === "model").map((s) => JSON.parse(s.wire))

describe("protocols", () => {
  it("the model is sent the same tool definition with and without MCP", () => {
    expect(toModel(mcp)[0]).toEqual(toModel(fc)[0])
  })
  it("MCP messages never reach the model", () => {
    for (const s of mcp.steps) if (s.from === "server" || s.to === "server") expect([s.from, s.to]).not.toContain("model")
  })
  it("requests an immediate response before polling the working task", () => {
    const send = JSON.parse(a2a.steps[2].wire.split("\n\n")[1])
    const { task } = JSON.parse(a2a.steps[3].wire).result
    const poll = JSON.parse(a2a.steps[4].wire.split("\n\n")[1])
    expect(send.method).toBe("SendMessage")
    expect(send.params.configuration.returnImmediately).toBe(true)
    expect(task.status.state).toBe("TASK_STATE_WORKING")
    expect(poll).toMatchObject({ method: "GetTask", params: { id: task.id } })
  })
  it("step counts and versions", () => {
    expect(TRACKS.map((t) => t.steps.length)).toEqual([5, 6, 6])
    expect(mcp.steps[0].wire).toContain("MCP-Protocol-Version: 2026-07-28")
    expect(a2a.steps[2].wire).toContain("A2A-Version: 1.0")
  })
})
