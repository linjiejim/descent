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
import { OPENINGS, TOP, draw, isOver } from "@/site/home/draw"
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
    const chars = Array.from(FIRST.opening)
    FIRST_BARS.forEach((bars) => {
      const now = look(chars.join(""))
      expect(now.top.map((c) => c.ch)).toEqual(bars.map(([ch]) => ch))
      now.top.forEach((c, i) => expect(c.p).toBeCloseTo(bars[i][1], 5))
      const i = draw(now, FIRST.run, chars.length)
      // the rounded numbers in the file draw the same character
      expect(draw({ top: bars.map(([ch, p]) => ({ ch, p })), rest: 0 }, FIRST.run, chars.length)).toBe(i)
      chars.push(now.top[i].ch)
    })
    expect(chars.join("")).toBe(FIRST.text)
    expect(isOver(chars)).toBe(true)
    expect(FIRST.poems).toBe(play.meta.trainPoems)
    expect(FIRST.others).toBe(play.tok.vocabSize - TOP)
    expect((bin.byteLength / 1e6).toFixed(1)).toBe(WEIGHTS_MB)
  })

  it("offers openings the model can read", () => {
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
    const ask = screen.getByRole("button", { name: "让它接着写" })
    ask.focus()
    fireEvent.click(ask)
    await pass(900)
    expect(poem()).toBe(`${START}人`)
    await pass(9000)
    expect(poem()).toBe(FIRST.text)
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "再写一首" }))
  })

  it("can be stopped, looked back at, and given another character", async () => {
    open()
    press("让它接着写")
    await pass(900)
    fireEvent.click(screen.getAllByRole("button", { name: "停一下" })[0])
    await pass(5000)
    expect(poem()).toBe(`${START}人`)
    press(/^第 13 个字「不」/)
    expect(screen.getByText("「不」是从这里面挑出来的")).toBeTruthy()
    press(/^换成「春」/)
    expect(poem()).toBe("春风吹碧水，月暮南西流。春")
  })

  it("walks over the paper with the arrow keys", () => {
    open()
    const ask = screen.getByRole("button", { name: "让它接着写" })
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
    fireEvent.click(screen.getAllByRole("button", { name: "接一个字" })[0])
    expect(poem()).toBe(`${START}人`)
    await pass(9000)
    expect(poem()).toBe(`${START}人`)
    press("明月")
    await pass(9000)
    expect(poem()).toBe("明月")
  })

  it("says so when the model can't be fetched, and goes on once it can", async () => {
    open()
    press("明月")
    vi.useRealTimers()
    const again = await screen.findByRole("button", { name: "再试一次" }, { timeout: 8000 })
    expect(screen.getByRole("alert").textContent).toContain("模型没有下载下来")
    download = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(weights) } as unknown as Response)
    fireEvent.click(again)
    expect(await screen.findByRole("button", { name: /^接「月」/ }, { timeout: 8000 })).toBeTruthy()
    await vi.waitFor(() => expect(poem().length).toBeGreaterThan(2), { timeout: 5000 })
  })

  it("leads to the first lesson, and lists every chapter and lesson", () => {
    open()
    expect(screen.getByRole("link", { name: /开始第一课/ }).getAttribute("href")).toBe("/learn/start/play")
    for (const c of course.curriculum.CHAPTERS) expect(document.querySelector(`main a[href="/learn/${c.id}"]`)?.textContent, c.id).toContain(c.title)
    for (const l of course.curriculum.LESSONS) expect(document.querySelector("main")!.textContent).toContain(l.lesson.title)
  })
})
