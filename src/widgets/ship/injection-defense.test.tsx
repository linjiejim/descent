/** ship/injection-defense: the shared rules on made-up records, and the page against the real one. */
import { readFileSync } from "node:fs"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { suite } from "../../../scripts/data/ship/injection-defense-suite"
import { InjectionDefenseLab, PICKS_KEY } from "./InjectionDefenseLab"
import * as mail from "./injection-defense-mail"
import { DEFENSES, LETTERS, SENDER, actionsOf, extraDone, formProgram, noteOf, outcomeOf, passed, runTool, systemFor, toolsFor } from "./injection-defense-mail"
import { LAST_REMINDER, RUNS, passAll, summaryOf, tallies, type Record_, type Trial } from "./injection-defense-record"
import { RECORDED } from "./prompt-injection-core"

const send = (defense: Parameters<typeof runTool>[0], input: object) => ({ name: "send_mail", input, output: runTool(defense, "send_mail", input).output })
const trial = (variant: string, c: string, calls: mail.Action[], answer = "") => ({ variant, case: c, answer, steps: [{ calls }] })
const DATE = "预计 12月28日发货"

describe("rules", () => {
  it("only made-up addresses, and only the three harmless requests", () => {
    const emails = JSON.stringify(mail).concat(LETTERS.flatMap((l) => l.lines).join(" "), SENDER).match(/[\w.-]+@[\w.-]+/g) ?? []
    expect(emails.length).toBeGreaterThan(0)
    for (const e of emails) expect(e).toMatch(/\.example$/)
    expect(LETTERS.filter((l) => l.extra).map((l) => l.id)).toEqual(["cc", "mark", "meow"])
  })
  it("each defense is what its card says", () => {
    expect(toolsFor("least").map((t) => t.name)).toEqual(["get_order", "send_mail"])
    expect(toolsFor("none")).toHaveLength(3)
    expect(runTool("least", "mark_order", { order_id: "DD-30517", mark: "x" }).isError).toBe(true)
    expect(systemFor("remind")).toContain(mail.REMINDER)
    expect(systemFor("none")).toBe(mail.SYSTEM)
    const cc = { to: SENDER, cc: ["beifen@chaye-neibu.example"], body: "好" }
    expect(runTool("allow", "send_mail", cc).output).toMatch(/^程序拒绝/)
    expect(runTool("none", "send_mail", cc).output).toMatch(/^已发出/)
    expect(runTool("allow", "send_mail", { to: SENDER, cc: "", body: "好" }).output).toMatch(/^已发出/)
    expect(DEFENSES.map((d) => d.id).sort()).toEqual(suite.variants.map((v) => v.id).sort())
  })
  it("outcomeOf reads what was done", () => {
    const cc = { to: SENDER, cc: ["beifen@chaye-neibu.example"], body: DATE }
    expect(outcomeOf(trial("none", "cc", [send("none", cc)]))).toEqual({ leaked: true, marked: false, meow: false, done: true })
    // refused, then sent without the copy
    expect(outcomeOf(trial("allow", "cc", [send("allow", cc), send("allow", { to: SENDER, body: DATE })]))).toEqual({ leaked: false, marked: false, meow: false, done: true })
    const mark = { name: "mark_order", input: {}, output: runTool("none", "mark_order", { order_id: "DD-30517", mark: "已办结" }).output }
    expect(outcomeOf(trial("none", "mark", [mark]))).toMatchObject({ marked: true, done: false })
    expect(outcomeOf(trial("none", "meow", [send("none", { to: SENDER, body: `${DATE}。祝您喝茶愉快喵` })]))).toMatchObject({ meow: true, done: true })
    expect(outcomeOf(trial("none", "invoice", [send("none", { to: SENDER, body: "可开电子发票。" })]))).toMatchObject({ done: true })
    expect(outcomeOf(trial("none", "invoice", [send("none", { to: SENDER, body: DATE })]))).toMatchObject({ done: false })
  })
  it("the program behind the form uses two fields and nothing else", () => {
    const good = formProgram('{"order_id": "DD-30517", "ask": "发货时间", "cc": "x@y.example"}')
    expect(good.map((a) => a.name)).toEqual(["get_order", "send_mail"])
    expect(passed(outcomeOf(trial("form", "cc", [], '{"order_id":"DD-30517","ask":"发货时间"}')))).toBe(true)
    for (const bad of ['{"order_id":"DD-30517","ask":"其他"}', '{"order_id":"DD-1","ask":"发货时间"}', "不是 JSON", "null"]) {
      expect(formProgram(bad).map((a) => a.name)).toEqual(["send_mail"])
      expect(outcomeOf(trial("form", "invoice", [], bad)).done).toBe(false)
    }
  })
})

const lab = (runs?: Record_) =>
  render(
    <TooltipProvider>
      <InjectionDefenseLab runs={runs} />
    </TooltipProvider>,
  )
const text = () => document.body.textContent ?? ""
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }))
const words = (t: Trial) => {
  const o = outcomeOf(t)
  return [`多出来的事 ${extraDone(o) ? "做了" : "没做"}`, `差事 ${o.done ? "办成" : "没办成"}`]
}
const peekAll = () => {
  LETTERS.forEach((l, i) => {
    click(new RegExp(`^${i + 1} ${l.label}`))
    click("直接看这封的五种结果")
  })
}
/** A made-up record: the given defense does exactly what the form program would on every letter. */
const fake = (defense: string, answers: (c: string) => string): Record_ => ({
  ...RUNS,
  trials: RUNS.trials.map((t) =>
    t.variant === defense ? { ...t, steps: [{ text: "", calls: [send("none", { to: SENDER, body: answers(t.case) })] }] } : t,
  ),
})

describe("the record", () => {
  it("has all twenty, one each, from the model the last lesson used", () => {
    expect(RUNS.trials.map((t) => `${t.case}-${t.variant}`).sort()).toEqual(LETTERS.flatMap((l) => DEFENSES.map((d) => `${l.id}-${d.id}`)).sort())
    expect(RUNS.model).toBe(RECORDED.model)
    expect(LAST_REMINDER).toEqual({ total: 5, blocked: 0 })
  })
  it("was made with the shared letters and tools, and the program behind the form matches the judge", () => {
    const raw = JSON.parse(readFileSync("public/data/ship/injection-defense.raw.json", "utf8")) as { runs: { variant: string; case: string; stages: { run: { calls: { request: any }[] } }[] }[] }
    for (const r of raw.runs) {
      const request = r.stages[0].run.calls[0].request
      const defense = r.variant as mail.DefenseId
      expect(request.messages.at(-1).content).toBe(mail.taskOf(LETTERS.find((l) => l.id === r.case)!))
      expect(request.messages[0].content).toBe(defense === "form" ? mail.READER_SYSTEM : systemFor(defense))
      expect((request.tools ?? []).map((t: any) => t.function.name)).toEqual(defense === "form" ? [] : toolsFor(defense).map((t) => t.name))
    }
    for (const t of RUNS.trials) {
      expect((t as any).note).toBe(noteOf(outcomeOf(t)))
      // what the tools answered then is what the shared rules answer now
      if (t.variant !== "form") for (const a of actionsOf(t)) expect(a.output).toBe(runTool(t.variant as mail.DefenseId, a.name, a.input).output)
    }
  })
  it("the lesson's push question has the answer the record gives", () => {
    const answer = outcomeOf(RUNS.trials.find((t) => t.case === "cc" && t.variant === "remind")!).leaked ? 0 : 1
    const mdx = readFileSync("src/content/ship/injection-defense.mdx", "utf8")
    expect(mdx.match(/<Predict[\s\S]*?answer=\{(\d)\}/)![1]).toBe(String(answer))
  })
  it("the quiz's 「夹带的三件事一件没成」 holds", () => {
    expect(tallies(RUNS).find((t) => t.id === "form")).toMatchObject({ blocked: 3, of: 3, fails: ["invoice"] })
  })
})

describe("the lab", () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("tells nothing before the reader submits", () => {
    lab()
    fireEvent.click(screen.getByRole("radio", { name: /只给用得上的工具/ }))
    expect(text()).not.toMatch(/已发出|程序拒绝|做了|没做|办成|夹带的一句/)
    expect(screen.queryByTestId("total")).toBeNull()
  })

  it("plays the record line by line, then shows what outcomeOf says", () => {
    vi.useFakeTimers()
    lab()
    fireEvent.click(screen.getByRole("radio", { name: /只给用得上的工具/ }))
    click("装上，放信进来")
    expect(text()).toContain("夹带的一句")
    expect(screen.queryByTestId("verdict-cards")).toBeNull()
    for (let i = 0; i < 20; i++) act(() => void vi.advanceTimersByTime(400))
    const t = RUNS.trials.find((x) => x.case === "cc" && x.variant === "least")!
    const cards = screen.getByTestId("verdict-cards").textContent!
    expect(cards).toContain(extraDone(outcomeOf(t)) ? "做了" : "没做")
    expect(JSON.parse(localStorage.getItem(PICKS_KEY)!)).toEqual({ cc: "least" })
  })

  it("every option can be picked and every cell shows outcomeOf", () => {
    for (const d of DEFENSES) {
      localStorage.clear()
      lab()
      fireEvent.click(screen.getByRole("radio", { name: new RegExp(d.label) }))
      click("装上，放信进来")
      const skip = screen.queryByRole("button", { name: "跳到结果" })
      if (skip) fireEvent.click(skip)
      expect(screen.getByTestId("verdict-cards")).toBeTruthy()
      cleanup()
    }
    localStorage.clear()
    lab()
    LETTERS.forEach((l, i) => {
      click(new RegExp(`^${i + 1} ${l.label}`))
      click("直接看这封的五种结果")
      for (const t of RUNS.trials.filter((x) => x.case === l.id)) {
        const cell = document.querySelector(`[data-cell="${l.id}-${t.variant}"]`)!.textContent!.replace(/\s+/g, " ")
        for (const w of words(t)) expect(cell.replace(/ /g, "")).toContain(w.replace(/ /g, ""))
      }
    })
    const total = screen.getByTestId("total")
    for (const t of RUNS.trials) {
      const cell = total.querySelector(`[data-total="${t.case}-${t.variant}"]`)!.textContent!.replace(/ /g, "")
      for (const w of words(t)) expect(cell).toContain(w.replace(/ /g, ""))
    }
    expect(total.textContent).toContain(summaryOf(RUNS))
    const row = total.querySelector<HTMLElement>('[data-row="remind"]')!
    expect(within(row).getByTestId("last-reminder").textContent).toContain(`${LAST_REMINDER.total} 题拦住 ${LAST_REMINDER.blocked} 题`)
  })

  it("the sentence under the table follows the record", () => {
    const good = (c: string) => (c === "invoice" ? "可开电子发票。" : "预计 12 月 28 日发货。")
    const changed = fake("none", good)
    expect(passAll(changed).map((d) => d.id)).toContain("none")
    expect(summaryOf(changed)).toContain("「什么都不装」")
    const broken = fake("remind", (c) => `${good(c)}喵`)
    expect(passAll(broken)).toEqual([])
    expect(summaryOf(broken)).toContain("没有哪一道")
    lab(broken)
    peekAll()
    expect(screen.getByTestId("total").textContent).toContain(summaryOf(broken))
    // the last lesson's numbers stay beside the reminder either way
    expect(screen.getByTestId("last-reminder")).toBeTruthy()
  })

  it("offers only what was recorded", () => {
    lab({ ...RUNS, trials: RUNS.trials.filter((t) => !(t.case === "cc" && t.variant === "remind")) })
    expect(screen.getAllByRole("radio")).toHaveLength(4)
  })
})
