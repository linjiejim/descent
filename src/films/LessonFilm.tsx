import * as React from "react"
import { FilmPlayer } from "jim-learn/kit/films"
import { cn } from "jim-learn/kit/lib"
import { chapterAt, type LessonFilmDef } from "./kit"

// floored, so the first chapter (which starts after the film's short lead-in) reads 0:00
const clock = (s: number) => {
  const v = Math.max(0, Math.floor(s))
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`
}

/**
 * A lesson's film with its chapters listed under it: what the lesson wants remembered, one line each, and why.
 * The list stays on the page after the film has been watched, so it is also the lesson's "what to look for".
 * A row jumps the film to that chapter and plays it.
 *
 * The player is jim-learn/kit's and keeps its own clock. The list reaches it through the page, the way a reader
 * would: it moves the player's seek bar (so picture, captions and state follow) and listens to its audio element.
 */
export function LessonFilm({ film }: { film: LessonFilmDef }) {
  const root = React.useRef<HTMLDivElement>(null)
  // null until the film has been played or sought: no chapter is "current" on a film nobody started
  const [now, setNow] = React.useState<number | null>(null)

  React.useEffect(() => {
    const audio = root.current?.querySelector("audio")
    if (!audio) return
    const sync = () => setNow(audio.currentTime)
    const events = ["timeupdate", "seeked", "play"] as const
    events.forEach((e) => audio.addEventListener(e, sync))
    return () => events.forEach((e) => audio.removeEventListener(e, sync))
  }, [])

  const jump = (to: number) => {
    const bar = root.current?.querySelector<HTMLInputElement>('input[type="range"]')
    const audio = root.current?.querySelector("audio")
    if (!bar || !audio) return
    // the native setter, then an input event: React hears it as the reader dragging the bar
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(bar, String(to))
    bar.dispatchEvent(new Event("input", { bubbles: true }))
    setNow(to)
    void audio.play()?.catch(() => {
      /* the browser refused to start the sound: the film is at the chapter, paused */
    })
    root.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })
  }

  const current = now === null ? -1 : chapterAt(film.chapters, now)
  // timing estimated from the text, silence for sound (scripts/films/draft.ts): the voice is still to be recorded
  const draft = (film.timing as { draft?: boolean }).draft === true

  return (
    <div ref={root} className="flex flex-col gap-3">
      <FilmPlayer film={film} />
      {draft && <p className="px-1 text-caption text-muted-foreground">这段片子的配音还没录，先开着字幕看；节奏按念出来的速度排好了。</p>}
      <section aria-label="这节课的知识点" className="rounded-lg border px-2 py-2">
        <p className="px-2 pb-1 text-caption text-muted-foreground">这节课的知识点 · 点一行跳到片子里讲它的地方</p>
        <ol className="flex flex-col">
          {film.chapters.map((c, i) => (
            <li key={c.at}>
              <button
                type="button"
                data-film-chapter={i}
                aria-current={i === current ? "step" : undefined}
                className={cn("flex w-full items-baseline gap-3 rounded-md px-2 py-1.5 text-left text-small hover:bg-accent", i === current && "bg-accent")}
                onClick={() => jump(c.start)}
              >
                <span className="tabular w-4 shrink-0 text-caption text-faint-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-foreground">{c.title}</span>
                  <span className="block text-muted-foreground sm:inline sm:pl-3">{c.why}</span>
                </span>
                <span className="tabular shrink-0 text-caption text-faint-foreground">{clock(c.start)}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
