/**
 * <Challenge>: goals judged by the widget, kept in localStorage under descent:goals, cleared by 重来.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Challenge, GOALS_KEY, type Goal } from "@/lab"

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const goals = (aMet: boolean, bMet = false): Goal[] => [
  { id: "a", text: "目标甲", met: aMet, status: "现在 0.7", hint: "试试大一点的学习率" },
  { id: "b", text: "目标乙", met: bMet },
]

const stored = () => JSON.parse(localStorage.getItem(GOALS_KEY) ?? "{}") as Record<string, number>
const item = (id: string) => document.querySelector(`[data-goal=${id}]`)!

describe("<Challenge>", () => {
  it("uses the site's storage prefix", () => {
    expect(GOALS_KEY).toBe("descent:goals")
  })

  it("records a goal when it is met, keeps it when the numbers move on, and announces it once", () => {
    const { rerender } = render(<Challenge id="ch/x" goals={goals(false)} />)
    expect(screen.getByText("0 / 2 达成")).toBeTruthy()
    expect(screen.getByText("现在 0.7")).toBeTruthy()
    rerender(<Challenge id="ch/x" goals={goals(true)} />)
    expect(Object.keys(stored())).toEqual(["ch/x/a"])
    expect(item("a").hasAttribute("data-reached")).toBe(true)
    expect(screen.getByText("达成：目标甲。")).toBeTruthy()
    rerender(<Challenge id="ch/x" goals={goals(false)} />)
    expect(item("a").hasAttribute("data-reached")).toBe(true)
    rerender(<Challenge id="ch/x" goals={goals(false, true)} />)
    expect(screen.getByText("全部达成")).toBeTruthy()
    expect(screen.getByText("达成：目标乙。全部目标都达成了。")).toBeTruthy()
  })

  it("remembers across a reload and keeps challenges apart", () => {
    localStorage.setItem(GOALS_KEY, JSON.stringify({ "ch/x/b": 1, "other/a": 2 }))
    render(<Challenge id="ch/x" goals={goals(false)} />)
    expect(item("b").hasAttribute("data-reached")).toBe(true)
    expect(item("a").hasAttribute("data-reached")).toBe(false)
    expect(screen.getByText("1 / 2 达成")).toBeTruthy()
  })

  it("starts over: clears only this challenge and resets the experiment", () => {
    localStorage.setItem(GOALS_KEY, JSON.stringify({ "ch/x/a": 1, "other/a": 2 }))
    const onRestart = vi.fn()
    render(<Challenge id="ch/x" goals={goals(false)} onRestart={onRestart} />)
    act(() => fireEvent.click(screen.getByRole("button", { name: /重来/ })))
    expect(stored()).toEqual({ "other/a": 2 })
    expect(onRestart).toHaveBeenCalledOnce()
    expect(screen.getByText("0 / 2 达成")).toBeTruthy()
  })

  it("folds a hint until asked for", () => {
    render(<Challenge id="ch/x" goals={goals(false)} />)
    expect(screen.queryByText("试试大一点的学习率")).toBeNull()
    const toggle = screen.getByRole("button", { name: /提示/ })
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
    fireEvent.click(toggle)
    expect(screen.getByText("试试大一点的学习率")).toBeTruthy()
    expect(toggle.getAttribute("aria-expanded")).toBe("true")
  })

  it("survives broken storage", () => {
    localStorage.setItem(GOALS_KEY, "{not json")
    render(<Challenge id="ch/x" goals={goals(true)} />)
    expect(item("a").hasAttribute("data-reached")).toBe(true)
  })
})
