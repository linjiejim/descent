import { T, enter, leave, type FilmDef, type Timing } from "jim-learn/kit/films"

/*
 * The film stage as Descent's films see it: jim-learn/kit's tools (Scene, T, Svg, Draw, enter, glide, spring,
 * camera…), a little 3D (three.tsx), and the chapters a lesson film is cut into. Each film imports from "../../kit".
 *
 * A Descent film is the lesson told once before the reader does anything: three to four minutes, four to six
 * chapters, one per thing the lesson wants remembered. film.json names the chapters; the player lists them
 * under the picture (LessonFilm.tsx) and the stage shows which one is on (ChapterMark).
 */
export * from "jim-learn/kit/films"
export * from "./three"

/** A chapter as film.json writes it. */
export interface ChapterScript {
  /** The line id or beat name it starts at. */
  at: string
  /** What it teaches, as a name: "学习率". */
  title: string
  /** Why it is worth the reader's attention, in one short line. */
  why: string
}

export interface Chapter extends ChapterScript {
  /** Seconds into the film. */
  start: number
}

export interface LessonFilmDef extends FilmDef {
  chapters: Chapter[]
}

/** film.json's chapters with their times from timing.json. */
export function chaptersOf(script: { chapters: ChapterScript[] }, timing: Timing): Chapter[] {
  return script.chapters.map((c) => {
    const start = timing.beats[c.at]
    if (start === undefined) throw new Error(`film chapter "${c.title}": film.json has no line or beat named "${c.at}"`)
    return { ...c, start }
  })
}

/** The chapter playing at `t`: its index, or −1 before the first one starts. */
export function chapterAt(chapters: Chapter[], t: number): number {
  let at = -1
  for (let i = 0; i < chapters.length; i++) if (chapters[i].start <= t + 0.05) at = i
  return at
}

/**
 * Which chapter is on, in the stage's top-left corner: "2 / 5  学习率". Each title fades in at its chapter's start
 * and out just before the next, so the corner never shows two.
 */
export function ChapterMark({ t, chapters, color = "var(--muted-foreground)" }: { t: number; chapters: Chapter[]; color?: string }) {
  return (
    <>
      {chapters.map((c, i) => {
        const end = chapters[i + 1]?.start ?? Infinity
        const o = Math.min(enter(t, c.start, 0.4), leave(t, end - 0.3, 0.3))
        return (
          <T key={c.at} x={3} y={3.6} size={2.4} anchor="start" color={color} o={o}>
            <span className="tabular">
              {i + 1} / {chapters.length}
            </span>
            <span style={{ marginLeft: "0.7em" }}>{c.title}</span>
          </T>
        )
      })}
    </>
  )
}

/**
 * A term the moment it is named: the word, and under it the one line that says what it is. (x, y) is the centre
 * of the word. Keep the gloss to a dozen characters or so: the narration carries the rest.
 */
export function Term({ x, y, word, gloss, o = 1, color, size = 4.4, scale = 1, anchor = "middle" }: { x: number; y: number; word: string; gloss?: string; o?: number; color?: string; size?: number; scale?: number; anchor?: "start" | "middle" | "end" }) {
  return (
    <>
      <T x={x} y={y} size={size} weight={600} color={color} o={o} scale={scale} anchor={anchor}>
        {word}
      </T>
      {gloss && (
        <T x={x} y={y + size * 0.95} size={Math.max(2.4, size * 0.58)} color="var(--muted-foreground)" o={o} anchor={anchor}>
          {gloss}
        </T>
      )}
    </>
  )
}
