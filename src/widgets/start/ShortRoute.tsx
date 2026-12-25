import * as React from "react"
import { ArrowRight, Check } from "lucide-react"
import { Link, useLocation } from "react-router"
import { useCourse, useLocalePath } from "jim-learn/kit"
import { Button } from "@/lab"
import { chapterPath, lessonPath, type LessonRef } from "@/curriculum/curriculum"
import { hours } from "./map"
import { SHORT_ROUTE, SHORT_ROUTE_LESSONS, SHORT_ROUTE_MINUTES, SHORT_ROUTE_WHY } from "./short-route"

/*
 * The short route on the course map: its chapters in order, each a link, with how far the reader has got, and one
 * button to the first lesson of it they haven't done. It reads the course's own progress and keeps none of its own.
 */

/** The first lesson of the route not done yet, leaving out this page itself. Exported for the tests. */
export function nextOnRoute(isDone: (key: string) => boolean): LessonRef | undefined {
  return SHORT_ROUTE_LESSONS.find((l) => l.key !== "start/map" && !isDone(l.key))
}

/** The section's address: the home page and the lesson's first lines link to it. */
export const SHORT_ROUTE_HASH = "short-route"

export function ShortRoute() {
  const localePath = useLocalePath()
  const { isDone } = useCourse().progress.useProgress()
  const next = nextOnRoute(isDone)
  const { hash } = useLocation()
  const root = React.useRef<HTMLElement>(null)
  // the lesson's text comes after the page, too late for the shell's own scroll to a section
  React.useEffect(() => {
    if (hash === `#${SHORT_ROUTE_HASH}`) root.current?.scrollIntoView?.({ block: "start" })
  }, [hash])
  return (
    <section ref={root} id={SHORT_ROUTE_HASH} aria-label="短路线" className="not-prose my-6 scroll-mt-36 rounded-lg border">
      <ol className="m-0 list-none divide-y p-0">
        {SHORT_ROUTE.map((c, i) => {
          const done = c.lessons.filter((l) => isDone(l.key)).length
          return (
            <li key={c.chapter.id}>
              <Link to={localePath(chapterPath(c.chapter.id))} className="flex items-baseline gap-3 px-4 py-2.5 transition-colors duration-(--duration-fast) hover:bg-accent">
                <span className="tabular w-3 shrink-0 text-caption text-faint-foreground">{i + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-x-3 sm:flex-row sm:items-baseline">
                  <span className="shrink-0 text-body font-medium text-foreground sm:w-36">{c.chapter.title}</span>
                  <span className="text-small text-muted-foreground">{SHORT_ROUTE_WHY[c.chapter.id as keyof typeof SHORT_ROUTE_WHY]}</span>
                </span>
                <span className="tabular shrink-0 text-caption text-muted-foreground">
                  {done === c.lessons.length ? <Check aria-label="学完了" className="inline size-3.5 text-success" /> : done > 0 ? `${done} / ${c.lessons.length} 节` : `${c.lessons.length} 节`}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-3">
        <span className="tabular text-small text-muted-foreground">
          共 {SHORT_ROUTE_LESSONS.length} 节，约 {hours(SHORT_ROUTE_MINUTES)} 小时
        </span>
        {next && (
          <Button asChild size="sm" variant="secondary">
            <Link to={localePath(lessonPath(next.key))}>
              去《{next.lesson.title}》
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}
