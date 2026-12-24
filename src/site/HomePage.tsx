import { ArrowRight } from "lucide-react"
import { Link } from "react-router"
import { BrandMark, SidebarToggle, useCourse, useKitText, useLocale, useLocalePath } from "jim-learn/kit"
import { Button } from "jim-learn/kit/ui"
import { COURSES } from "jim-learn/courses"
import { Chapters } from "./home/Chapters"
import { Poem } from "./home/Poem"

/**
 * This course's own home page, not the kit's: one line, one button, a small model to play with, then the contents.
 * It is a wide page (Shell.tsx), so the sidebar with search, account and appearance is folded behind the button at
 * the top left.
 */
export function HomePage() {
  const course = useCourse()
  const progress = course.progress.useProgress()
  const locale = useLocale()
  const to = useLocalePath()
  const t = useKitText()
  const { LESSONS, lessonPath, lessonText } = course.curriculum
  const next = progress.next
  const others = COURSES.filter((c) => c.id !== course.site.accountApp && c.status === "live")

  return (
    <div className="min-h-full">
      <header className="flex h-14 items-center gap-2 px-3 sm:px-5">
        <SidebarToggle />
        <span className="flex items-center gap-2 text-body font-semibold">
          <BrandMark className="size-5" />
          {course.site.name}
        </span>
        <Link to={to("/glossary")} className="ml-auto rounded-md px-2 py-1 text-body text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground">
          {t.nav.glossary}
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-8">
        <section className="pt-6 text-center sm:pt-10">
          <h1 className="text-display font-semibold sm:text-hero">
            {/* on a phone it breaks at the comma */}
            <span className="inline-block">亲手训练一个小语言模型，</span>
            <span className="inline-block">再把它拆开看</span>
          </h1>
          <p className="mt-3 text-reading text-muted-foreground">从梯度下降开始，一路讲到大模型和 Agent。</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Button asChild variant="primary" size="lg">
              <Link to={to(lessonPath(next.key))}>
                {progress.started ? t.home.resume(lessonText(next.key, next.lesson, locale).title) : t.home.start}
                <ArrowRight />
              </Link>
            </Button>
            {progress.started && (
              <p className="tabular text-small text-muted-foreground">
                {t.home.progressCount(progress.count, LESSONS.length)}
              </p>
            )}
          </div>
        </section>

        <section aria-label="玩一下" className="pt-8 sm:pt-10">
          <Poem />
        </section>

        <Chapters />
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 pb-10 text-small text-muted-foreground sm:px-8">
        <span>同系列的课</span>
        {others.map((c) => (
          <a key={c.id} href={c.url} className="underline decoration-input underline-offset-4 transition-colors duration-(--duration-fast) hover:text-foreground hover:decoration-foreground">
            {c.name}，{c.subtitle}
          </a>
        ))}
      </footer>
    </div>
  )
}
