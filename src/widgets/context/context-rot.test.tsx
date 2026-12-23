import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { ContextRotLab } from "./ContextRotLab"
import { LEVELS, RUNS, cell, firstWrong } from "./context-rot-core"
import { EVENTS, SEEDS, SIZES, idOf, logOf, messageOf } from "./context-rot-shop"
import raw from "../../../public/data/context/context-rot.raw.json"

describe("context/context-rot record", () => {
  it("was recorded from the logs this code makes", () => {
    const sent = (raw as any).calls.find((c: any) => c.id === idOf("sum", "short", 1)).request.messages[1].content
    expect(sent).toBe(messageOf("short", 1, "sum"))
  })
  it("keeps the needed lines at every length", () => {
    for (const s of SIZES)
      for (const seed of SEEDS) {
        const lines = logOf(s.id, seed, "sum").split("\n")
        expect(lines).toHaveLength(s.lines)
        expect(lines.map((l) => l.replace(/^\d+\. /, "")).filter((l) => l.startsWith("张敏借走") || l.startsWith("张敏归还")).filter((l) => EVENTS.includes(l))).toHaveLength(5)
      }
    expect(6 - 2 + 5 - 3 + 1).toBe(7)
  })
  it("says what the page says", () => {
    expect(RUNS.totalCalls).toBe(30)
    expect(LEVELS.map((l) => cell("find", l.id).right)).toEqual([1, 5, 5, 5])
    expect(LEVELS.map((l) => cell("sum", l.id).right)).toEqual([1, 0, 0, 0])
    expect([firstWrong("find"), firstWrong("sum")]).toEqual(["never", "short"])
  })
  it("reveals only after a bet", () => {
    const { container } = render(<ContextRotLab />)
    expect(container.querySelector("table")).toBeNull()
    expect(screen.getByRole("group", { name: "找一句话从哪一档开始答错" }).parentElement?.textContent).toContain("只有要用的 55、")
    expect(screen.getByRole("group", { name: "找五条再加减从哪一档开始答错" }).parentElement?.textContent).toContain("只有要用的 106、")
    expect(container.textContent).not.toContain("对 1 / 1")
    expect(Array.from(container.querySelectorAll("pre"), (pre) => pre.textContent)).toEqual([logOf("short", 1, "find"), logOf("short", 1, "sum")])
    fireEvent.click(screen.getByRole("button", { name: "直接看答案" }))
    expect(container.querySelector("table")).not.toBeNull()
    expect(container.textContent).toContain("对 1 / 1")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})
