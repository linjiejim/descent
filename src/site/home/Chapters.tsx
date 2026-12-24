import { Link } from "react-router"
import { useCourse, useLocale, useLocalePath } from "jim-learn/kit"

/**
 * The contents on the home page: every stage with its chapters. Kept plain on purpose, and in a file of its own: the
 * series is getting one chapter card for all its courses (a drawing, the name, one line), and it replaces this whole.
 */
export function Chapters() {
  const course = useCourse()
  const progress = course.progress.useProgress()
  const locale = useLocale()
  const to = useLocalePath()
  const { STAGES, LESSONS, chapterPath, chapterText, lessonText, stageText } = course.curriculum
  const hours = Math.round(LESSONS.reduce((sum, l) => sum + l.lesson.minutes, 0) / 60)
  return (
    <section aria-labelledby="contents" className="pb-20 pt-20 sm:pt-28">
      <h2 id="contents" className="text-title font-semibold">
        目录
        <span className="tabular ml-2 text-body font-normal text-muted-foreground">
          {LESSONS.length} 节，约 {hours} 小时
        </span>
      </h2>
      <ol className="mt-4 border-t">
        {STAGES.map((stage) => {
          const words = stageText(stage, locale)
          return (
            <li key={stage.id} className="grid gap-x-10 gap-y-4 border-b py-7 lg:grid-cols-[14rem_minmax(0,1fr)]">
              <div>
                <h3 className="text-heading font-semibold">{words.title}</h3>
                <p className="mt-1 max-w-xl text-small text-muted-foreground">{words.summary}</p>
              </div>
              <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {stage.chapters.map((chapter) => {
                  const { title, summary } = chapterText(chapter, locale)
                  return (
                    <li key={chapter.id}>
                      <Link
                        to={to(chapterPath(chapter.id))}
                        onPointerEnter={() => void course.art.load(chapter.id)}
                        onFocus={() => void course.art.load(chapter.id)}
                        className="group block"
                      >
                        <h4 className="flex items-center gap-2 text-body font-medium">
                          <chapter.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                          <span className="underline decoration-transparent underline-offset-4 transition-colors duration-(--duration-fast) group-hover:decoration-input">{title}</span>
                          <span className="tabular ml-auto text-caption font-normal text-faint-foreground">
                            {progress.chapterCount(chapter)}/{chapter.lessons.length}
                          </span>
                        </h4>
                        <p className="mt-1 text-small text-muted-foreground">{summary}</p>
                        <ul className="mt-1 flex flex-wrap gap-x-3 text-caption text-faint-foreground">
                          {chapter.lessons.map((l) => (
                            <li key={l.slug}>{lessonText(`${chapter.id}/${l.slug}`, l, locale).title}</li>
                          ))}
                        </ul>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
