import * as React from "react"
import { ArrowRight, Check, RotateCcw, Sigma, X } from "lucide-react"
import { Link } from "react-router"
import { useLocalePath, useOptionalCourse } from "jim-learn/kit"
import { cn } from "jim-learn/kit/lib"
import { Button } from "@/lab"
import { lessonPath } from "@/curriculum/curriculum"
import { MATH_CHECK, lessonOf } from "./math-check"

/*
 * The maths self-test: eight questions, one per lesson of 数学补给, in its order. A pick says right or wrong at once;
 * a wrong one says why and links to the lesson that teaches it, and can be tried again. The first pick of each
 * question is what counts: once all eight have one, the summary names the lessons to go through first. Nothing is
 * stored: it is a check, not a record.
 */

export const CHECK_TITLE = "数学自测"
/** The ninth button of every question: not knowing is an answer too, and counts as a lesson to go through. */
export const NOT_SURE = "不会，先补这一节"

function LessonLink({ slug }: { slug: string }) {
  const localePath = useLocalePath()
  const course = useOptionalCourse()
  const l = lessonOf(slug)
  const written = course?.isWritten(l.key) ?? false
  return (
    <Link
      to={localePath(lessonPath(l.key))}
      className="inline-flex items-center gap-0.5 text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-foreground"
    >
      《{l.lesson.title}》{written ? "" : "（编写中）"}
      <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  )
}

/** What the summary says once every question has a first pick. Exported for the tests. */
export function verdict(first: (number | null)[]): { right: number; missed: string[]; done: boolean } {
  const done = first.every((p) => p !== null)
  const missed = MATH_CHECK.filter((q, i) => first[i] !== null && first[i] !== q.answer).map((q) => q.slug)
  return { right: first.filter((p, i) => p === MATH_CHECK[i].answer).length, missed, done }
}

function Question({ i, picked, onPick }: { i: number; picked: number | null; onPick: (i: number, o: number) => void }) {
  const q = MATH_CHECK[i]
  const name = React.useId()
  const right = picked === q.answer
  const unsure = picked === q.options.length
  return (
    <li className="flex flex-col gap-2" data-check={q.slug}>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2">
        <span className="tabular text-caption text-faint-foreground">{i + 1}</span>
        <span className="text-caption text-muted-foreground">{lessonOf(q.slug).lesson.title}</span>
      </p>
      <p id={`${name}-q`} className="m-0 text-body font-medium">
        {q.question}
      </p>
      <div role="radiogroup" aria-labelledby={`${name}-q`} className="flex flex-wrap gap-1.5">
        {q.options.map((opt, o) => {
          const chosen = picked === o
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => onPick(i, o)}
              className={cn(
                "tabular inline-flex min-h-(--control-md) max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-left text-small",
                "transition-colors duration-(--duration-fast) hover:bg-accent",
                chosen && right && "border-success bg-success-subtle hover:bg-success-subtle",
                chosen && !right && "border-destructive bg-destructive-subtle hover:bg-destructive-subtle",
              )}
            >
              {chosen && right ? <Check aria-hidden className="size-3.5 shrink-0 text-success" /> : chosen ? <X aria-hidden className="size-3.5 shrink-0 text-destructive" /> : null}
              <span className="min-w-0">{opt}</span>
            </button>
          )
        })}
        <button
          type="button"
          role="radio"
          aria-checked={unsure}
          onClick={() => onPick(i, q.options.length)}
          className={cn(
            "inline-flex min-h-(--control-md) max-w-full items-center rounded-md border border-dashed px-2.5 py-1 text-left text-small text-muted-foreground",
            "transition-colors duration-(--duration-fast) hover:bg-accent",
            unsure && "border-solid border-foreground text-foreground",
          )}
        >
          {NOT_SURE}
        </button>
      </div>
      {picked !== null && (
        <p aria-live="polite" className="m-0 text-small">
          {unsure ? (
            <>
              <span className="font-medium">好。</span>
              <span className="text-muted-foreground"> 从这一节补起：</span>
              <LessonLink slug={q.slug} />
            </>
          ) : right ? (
            <>
              <span className="font-medium text-success">对。</span>
              <span className="text-muted-foreground"> {q.explain}</span>
            </>
          ) : (
            <>
              <span className="font-medium text-destructive">不对。</span>
              <span className="text-muted-foreground"> {q.hints[picked]} 补这一节：</span>
              <LessonLink slug={q.slug} />
            </>
          )}
        </p>
      )}
    </li>
  )
}

export function MathCheck() {
  const [picked, setPicked] = React.useState<(number | null)[]>(() => MATH_CHECK.map(() => null))
  const [first, setFirst] = React.useState<(number | null)[]>(() => MATH_CHECK.map(() => null))
  const pick = (i: number, o: number) => {
    setPicked((p) => p.map((x, j) => (j === i ? o : x)))
    setFirst((f) => f.map((x, j) => (j === i && x === null ? o : x)))
  }
  const restart = () => {
    setPicked(MATH_CHECK.map(() => null))
    setFirst(MATH_CHECK.map(() => null))
  }
  const v = verdict(first)
  const answered = first.filter((p) => p !== null).length

  return (
    <section aria-label={CHECK_TITLE} data-math-check className="not-prose my-6 flex flex-col gap-4 rounded-lg border px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-small font-medium text-foreground">
        <Sigma aria-hidden className="size-4" />
        {CHECK_TITLE}
        <span className="text-caption font-normal text-muted-foreground">
          {MATH_CHECK.length} 题，一题对应数学补给的一节；按第一次选的算，之后可以改选，看每个选项的解析
        </span>
      </div>
      <ol className="m-0 flex list-none flex-col gap-5 p-0">
        {MATH_CHECK.map((q, i) => (
          <Question key={q.slug} i={i} picked={picked[i]} onPick={pick} />
        ))}
      </ol>
      <div className="flex flex-col gap-2 border-t pt-3 text-small" aria-live="polite" data-check-summary>
        {!v.done ? (
          <p className="tabular m-0 text-muted-foreground">
            答了 {answered} / {MATH_CHECK.length} 题，第一次就选对 {v.right} 题。
          </p>
        ) : v.missed.length === 0 ? (
          <p className="tabular m-0">
            {MATH_CHECK.length} 题第一次都选对了。如果每题你都说得出为什么选这个，数学补给可以先跳过，从第一阶段开始；有哪题是猜中的，遇到再看那一节。
          </p>
        ) : (
          <>
            <p className="tabular m-0">
              第一次就选对 {v.right} / {MATH_CHECK.length} 题。先补这 {v.missed.length} 节（还没写好的先记下）；其余的如果说得出为什么选这个，可以先跳过：
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
              {v.missed.map((slug) => (
                <li key={slug}>
                  <LessonLink slug={slug} />
                </li>
              ))}
            </ul>
          </>
        )}
        <div>
          <Button size="sm" variant="secondary" onClick={restart} disabled={answered === 0}>
            <RotateCcw aria-hidden className="size-3.5" />
            清空答案，重做一遍
          </Button>
        </div>
      </div>
    </section>
  )
}
