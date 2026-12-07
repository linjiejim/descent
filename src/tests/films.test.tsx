/**
 * Every lesson film: its timing.json is up to date with its script, every frame renders without NaN (a beat the
 * stage asks for but the script doesn't name shows up as NaN in a position), the player starts idle with a play
 * button, and its chapters are the list under the picture: four to six, in order, each one a jump into the film.
 */
import { beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { curriculum } from "@/curriculum/curriculum"
import type { ChapterScript, LessonFilmDef } from "@/films/kit"
import { NO_FILM, PLACEHOLDERS } from "./lab-rules"

interface Script {
  lines: { id: string; text: string }[]
  chapters: ChapterScript[]
}

// loaded one by one, so a film that doesn't compile yet fails only its own tests
const films = import.meta.glob<{ film: LessonFilmDef; default: React.ComponentType }>("/src/films/*/*/Film.tsx")
const scripts = import.meta.glob<Script>("/src/films/*/*/film.json", { import: "default" })
const lessons = import.meta.glob("/src/content/*/*.mdx")

/** A film runs three to four minutes: long enough to tell the whole lesson once, short enough to watch before doing. */
const MIN_SECONDS = 150
const MAX_SECONDS = 270

it("every written lesson opens with a film", () => {
  const written = Object.keys(lessons).map((p) => p.replace("/src/content/", "").replace(/\.mdx$/, "")).filter((key) => !PLACEHOLDERS.has(key) && !NO_FILM.has(key))
  expect(written.length).toBeGreaterThan(0)
  expect(written.filter((key) => !films[`/src/films/${key}/Film.tsx`])).toEqual([])
})

describe.each(Object.keys(films))("%s", (path) => {
  const dir = path.replace(/Film\.tsx$/, "")
  const key = dir.replace("/src/films/", "").replace(/\/$/, "")
  let mod: Awaited<ReturnType<(typeof films)[string]>>
  let film: LessonFilmDef
  let script: Script | undefined
  beforeAll(async () => {
    mod = await films[path]()
    film = mod.film
    script = await scripts[`${dir}film.json`]?.()
  })

  it("belongs to a lesson that is written", () => {
    const [chapter, slug] = key.split("/")
    expect(curriculum.findLesson(chapter, slug), `${key} in curriculum.ts`).toBeTruthy()
    expect(lessons[`/src/content/${key}.mdx`], `src/content/${key}.mdx`).toBeTruthy()
  })

  it("timing.json matches film.json (rerun npm run films build after editing the script)", () => {
    expect(script, "film.json next to Film.tsx").toBeTruthy()
    expect(film.timing.lines.map((l) => [l.id, l.text])).toEqual(script!.lines.map((l) => [l.id, l.text]))
  })

  it("runs three to four minutes", () => {
    expect(film.timing.duration).toBeGreaterThanOrEqual(MIN_SECONDS)
    expect(film.timing.duration).toBeLessThanOrEqual(MAX_SECONDS)
  })

  it("is cut into four to six chapters, in order, each with a name and a reason", () => {
    const c = film.chapters
    expect(c.length).toBeGreaterThanOrEqual(4)
    expect(c.length).toBeLessThanOrEqual(6)
    expect(c[0].start, "the first chapter starts with the film").toBeLessThan(3)
    for (let i = 1; i < c.length; i++) expect(c[i].start, `chapter ${i + 1} after chapter ${i}`).toBeGreaterThan(c[i - 1].start + 10)
    for (const ch of c) {
      expect(ch.title.length, `title "${ch.title}"`).toBeLessThanOrEqual(14)
      expect(ch.why.length, `why "${ch.why}"`).toBeGreaterThan(6)
      expect(ch.why.length, `why "${ch.why}"`).toBeLessThanOrEqual(30)
      // a chapter starts where a narration line starts, never mid-sentence
      expect(film.timing.lines.some((l) => Math.abs(l.start - ch.start) < 0.01), `chapter "${ch.title}" starts at a line`).toBe(true)
    }
  })

  // one render every half second of film: past vitest's 5 s default when the whole suite runs on a busy machine
  it("draws every moment without NaN, asking only for beats the script names", { timeout: 60_000 }, () => {
    const { Stage, timing } = film
    const b = new Proxy(timing.beats, {
      get(beats, name) {
        if (typeof name === "string" && !(name in beats)) throw new Error(`the stage asks for beat "${name}", which film.json doesn't name`)
        return beats[name as string]
      },
    })
    for (let t = 0; t <= timing.duration + 0.5; t += 0.5) {
      const { container } = render(<Stage t={t} b={b} still={false} />)
      expect(container.innerHTML, `t = ${t}`).not.toMatch(/NaN|undefined/)
      cleanup()
    }
    for (const t of [30, 90, 150]) {
      const { container } = render(<Stage t={t} b={timing.beats} still />)
      expect(container.innerHTML, `still, t = ${t}`).not.toMatch(/NaN|undefined/)
      cleanup()
    }
  })

  it("starts idle; seeking shows the line being spoken; a chapter row jumps the film to that chapter", () => {
    // jsdom has no media playback: the chapter list calls play() after it seeks
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve())
    const Film = mod.default
    const { container } = render(
      <TooltipProvider>
        <Film />
      </TooltipProvider>,
    )
    expect(screen.getByRole("button", { name: /播放动画讲解/ })).toBeTruthy()
    const bar = screen.getByRole("slider", { name: "播放进度" }) as HTMLInputElement
    const first = film.timing.captions[1]
    fireEvent.change(bar, { target: { value: String(first.start + 0.5) } })
    expect(screen.queryByRole("button", { name: /播放动画讲解/ })).toBeNull()
    expect(screen.getAllByText(first.text).length).toBeGreaterThan(0)

    const rows = container.querySelectorAll<HTMLButtonElement>("[data-film-chapter]")
    expect(rows.length).toBe(film.chapters.length)
    film.chapters.forEach((c, i) => {
      expect(rows[i].textContent).toContain(c.title)
      expect(rows[i].textContent).toContain(c.why)
    })
    const third = film.chapters[2]
    fireEvent.click(rows[2])
    expect(Math.abs(Number(bar.value) - third.start)).toBeLessThan(0.06)
    expect(play).toHaveBeenCalled()
    expect(rows[2].getAttribute("aria-current")).toBe("step")
    expect(rows[1].getAttribute("aria-current")).toBeNull()
    play.mockRestore()
    cleanup()
  })
})
