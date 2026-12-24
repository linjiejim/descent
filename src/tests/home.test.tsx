/** The home page: the small model on it, that it works without waiting for the model, and where the page leads. */
import fs from "node:fs"
import path from "node:path"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter } from "react-router"
import { CourseProvider } from "jim-learn/kit"
import { TooltipProvider } from "jim-learn/kit/ui"
import { App } from "@/App"
import { course } from "@/course"
import { FIRST, FIRST_BARS } from "@/site/home/first-poem"
import { WEIGHTS_MB } from "@/site/home/Poem"
import { OPENINGS, draw, isOver, poemAt } from "@/site/home/draw"
import { lookWith } from "@/site/home/poem-model"
import { makePlayCore } from "@/widgets/start/play-model"

const bin = fs.readFileSync(path.resolve("public/data/start/tang-wujue-gpt.bin"))
const weights = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer
const play = makePlayCore(weights)

let calm = false
const original = window.matchMedia
/** What the weights' download does: fails unless a test says otherwise, so nothing here leans on the model by accident. */
let download: () => Promise<Response>

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  calm = false
  download = () => Promise.reject(new Error("offline"))
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduced-motion") && calm, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  vi.stubGlobal("fetch", () => download())
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.matchMedia = original
})

const open = () =>
  render(
    <TooltipProvider>
      <CourseProvider course={course}>
        <MemoryRouter initialEntries={["/"]}>
          <App />
        </MemoryRouter>
      </CourseProvider>
    </TooltipProvider>,
  )
const poem = () => screen.getByRole("group", { name: /^它写的诗/ }).getAttribute("aria-label")!.slice("它写的诗：".length)
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }))
/** Time passes in small steps: each character is a timer set after the one before it has been drawn. */
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(() => vi.advanceTimersByTimeAsync(100))
}
const START = "春风吹碧水，月暮南西流。不知何"

describe("the first poem", () => {
  it("is what the model writes: the file is current", () => {
    const look = lookWith(play)
    const { opening, run } = poemAt(0)
    const chars = Array.from(opening)
    FIRST_BARS.forEach((bars) => {
      const now = look(chars.join(""))
      expect(now.map((c) => c.ch)).toEqual(bars.map(([ch]) => ch))
      now.forEach((c, i) => expect(c.p).toBeCloseTo(bars[i][1], 5))
      const i = draw(now, run, chars.length)
      // the rounded numbers in the file draw the same character
      expect(draw(bars.map(([ch, p]) => ({ ch, p })), run, chars.length)).toBe(i)
      chars.push(now[i].ch)
    })
    expect(chars.join("")).toBe(FIRST.text)
    expect(isOver(chars)).toBe(true)
    expect(FIRST.poems).toBe(play.meta.trainPoems)
    expect((bin.byteLength / 1e6).toFixed(1)).toBe(WEIGHTS_MB)
  })

  it("takes turns with openings the model can read", () => {
    for (const o of OPENINGS) for (const ch of o) expect(play.tok.has(ch), ch).toBe(true)
  })
})

describe("home page", () => {
  it("opens halfway through a poem and stands still until it is pressed", async () => {
    open()
    expect(poem()).toBe(START)
    await pass(9000)
    expect(poem()).toBe(START)
  })

  it("writes the first poem to the end without the model, and hands the keyboard to the button", async () => {
    open()
    const ask = screen.getByRole("button", { name: "看看下一个字" })
    ask.focus()
    fireEvent.click(ask)
    await pass(900)
    expect(poem()).toBe(`${START}人`)
    await pass(9000)
    expect(poem()).toBe(FIRST.text)
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "换一首" }))
  })

  it("can be stopped, looked back at, and given another character", async () => {
    open()
    press("看看下一个字")
    await pass(900)
    press("停一下")
    await pass(5000)
    expect(poem()).toBe(`${START}人`)
    press(/^第 13 个字「不」/)
    expect(screen.getByText("当时抽中的「不」，正是概率最高的。")).toBeTruthy()
    press(/^换成「春」/)
    expect(poem()).toBe("春风吹碧水，月暮南西流。春")
    press(/^第 13 个字「春」/)
    expect(screen.getByText("「春」是你挑的。")).toBeTruthy()
  })

  it("walks over the paper with the arrow keys", () => {
    open()
    const ask = screen.getByRole("button", { name: "看看下一个字" })
    ask.focus()
    fireEvent.keyDown(ask, { key: "ArrowUp" })
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^第 10 个字「西」/)
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" })
    // the opening isn't the model's: the walk stops at the first character it wrote
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^第 4 个字「碧」/)
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" })
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^第 3 个字「吹」/)
  })

  it("runs nothing by itself with reduced motion: one press, one character", async () => {
    calm = true
    open()
    press("接着写")
    expect(poem()).toBe(`${START}人`)
    await pass(9000)
    expect(poem()).toBe(`${START}人`)
    for (let i = 0; i < 8; i++) press("接着写")
    expect(poem()).toBe(FIRST.text)
    press("换一首")
    await pass(9000)
    expect(poem()).toBe(OPENINGS[1])
  })

  it("says so when the model can't be fetched, and goes on once it can", async () => {
    calm = true
    open()
    for (let i = 0; i < 9; i++) press("接着写")
    press("换一首")
    vi.useRealTimers()
    const again = await screen.findByRole("button", { name: "再试一次" }, { timeout: 8000 })
    expect(screen.getByText("模型没有下载下来。")).toBeTruthy()
    download = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(weights) } as unknown as Response)
    fireEvent.click(again)
    expect(await screen.findByRole("button", { name: /^接「不」/ }, { timeout: 8000 })).toBeTruthy()
    press("接着写")
    expect(poem()).toBe("人工智不")
  })

  it("leads to the first lesson, and has a card for every chapter", () => {
    open()
    expect(screen.getByRole("link", { name: /开始第一课/ }).getAttribute("href")).toBe("/learn/start/play")
    for (const c of course.curriculum.CHAPTERS) expect(document.querySelector(`main a[href="/learn/${c.id}"]`)?.textContent, c.id).toContain(c.title)
  })
})
