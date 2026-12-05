import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chapterAt, chaptersOf, enter, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * PLACEHOLDER STAGE: the narration, its timing and the chapters are final; the picture is not drawn yet.
 * It shows the chapter being narrated, so the page, the player and the chapter list can be tried end to end.
 */
function Stage({ t }: StageProps) {
  const i = Math.max(0, chapterAt(CHAPTERS, t))
  const c = CHAPTERS[i]
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      <Term x={50} y={25} word={c.title} gloss={c.why} o={enter(t, c.start, 0.5)} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "梯度下降",
  audio,
  timing,
  poster: 40,
  Stage,
  chapters: CHAPTERS,
}

export default function GradientDescentFilm() {
  return <LessonFilm film={film} />
}
