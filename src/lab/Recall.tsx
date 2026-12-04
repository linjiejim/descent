import * as React from "react"
import { ArrowRight, Check, History, X } from "lucide-react"
import { Link } from "react-router"
import { useLocalePath } from "jim-learn/kit"
import { cn } from "jim-learn/kit/lib"
import { findLesson, lessonPath } from "@/curriculum/curriculum"

/*
 * The question a lesson opens with: one point from an earlier lesson, thirty seconds. A single choice like
 * <Quiz>, but lighter (a rule on the left instead of a card, smaller type) and labelled 回想. A wrong pick
 * links back to the lesson it came from, by its title in the curriculum. It is not a quiz: it carries
 * data-recall, not data-quiz, so it does not count towards a lesson's two <Quiz>.
 */
export function Recall({
  from,
  question,
  options,
  answer,
  explain,
}: {
  /** "<chapter id>/<lesson slug>" of the lesson this comes from. */
  from: string
  question: React.ReactNode
  options: React.ReactNode[]
  answer: number
  explain?: React.ReactNode
}) {
  const [picked, setPicked] = React.useState<number | null>(null)
  const name = React.useId()
  const localePath = useLocalePath()
  const [chapterId, slug] = from.split("/")
  const source = findLesson(chapterId, slug)
  const right = picked === answer

  return (
    <div data-recall={from} data-missing={source ? undefined : ""} className="not-prose my-6 border-l-2 pl-4 text-small">
      <p className="flex items-center gap-1.5 text-caption text-faint-foreground">
        <History aria-hidden className="size-3.5" />
        回想
        {source && <span className="min-w-0 truncate">· {source.lesson.title}</span>}
      </p>
      <p id={`${name}-q`} className="mt-0.5 text-body font-medium">
        {question}
      </p>
      <div role="radiogroup" aria-labelledby={`${name}-q`} className="mt-2 flex flex-wrap gap-1.5">
        {options.map((opt, i) => {
          const chosen = picked === i
          const showRight = chosen && right
          const showWrong = chosen && !right
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => setPicked(i)}
              className={cn(
                "inline-flex min-h-(--control-md) max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-left",
                "transition-colors duration-(--duration-fast) hover:bg-accent",
                showRight && "border-success bg-success-subtle hover:bg-success-subtle",
                showWrong && "border-destructive bg-destructive-subtle hover:bg-destructive-subtle",
              )}
            >
              {showRight ? <Check aria-hidden className="size-3.5 shrink-0 text-success" /> : showWrong ? <X aria-hidden className="size-3.5 shrink-0 text-destructive" /> : null}
              <span className="min-w-0">{opt}</span>
            </button>
          )
        })}
      </div>
      {picked != null && (
        <p aria-live="polite" className="mt-2">
          {right ? (
            <>
              <span className="font-medium text-success">对。</span>
              {explain && <span className="text-muted-foreground"> {explain}</span>}
            </>
          ) : (
            <>
              <span className="font-medium text-destructive">不对，再想想。</span>
              {source ? (
                <Link
                  to={localePath(lessonPath(source.key))}
                  className="ml-1 inline-flex items-center gap-0.5 text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-foreground"
                >
                  回去看《{source.lesson.title}》
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              ) : (
                <span className="text-muted-foreground"> 出处 {from} 不在课程目录里。</span>
              )}
            </>
          )}
        </p>
      )}
    </div>
  )
}
